"""Import a sanitized Sapphire public-data report into the local GEV panel.

This is a local file adapter only. It does not run tools, make network requests,
or attach host/ASN records to map coordinates or medical facilities.
"""
from __future__ import annotations

import argparse
from collections import Counter
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import tempfile
from urllib.parse import urlparse

TOOLS = {"amass", "spiderfoot", "shodan", "masscan", "nmap"}
STATUSES = {"COMPLETE", "PARTIAL", "DATA_UNAVAILABLE", "ERROR"}
SOURCE_LABELS = {
    "api.certspotter.com": "Cert Spotter public CT",
    "rdap.org": "RDAP public registry",
    "crt.sh": "crt.sh public CT",
    "scans.io": "Scans.io historical corpus",
}
TEXT_SOURCES = {"cert spotter public ct": "Cert Spotter public CT"}
LICENSE_LABELS = {
    "not verified; review source terms before redistribution": "Reuse terms unverified; review before redistribution",
    "scans.io repository: non-commercial use only; no explicit redistribution grant verified": "Non-commercial use only; redistribution terms unresolved",
    "synthetic fixture only": "Synthetic test fixture",
}
LIMITATIONS = {
    "certificate names can be stale; ct does not prove host availability",
    "no per-host ip discovery or active resolution",
    "asn metadata uses explicitly supplied --asn or a caida organization-name query; never inferred per-host ownership",
    "historical dataset observations; not current host state",
    "defense filter is limited to supplied labels and organization text",
    "masscan counts observations, including repeated observations; not distinct hosts",
    "result cap reached",
    "no covered requested hosts in supplied corpus",
    "certificate_only: no port/product dataset supplied; fields remain null",
}
KINDS = {"hostname", "domain_registry", "asn_registry", "asn_org", "historical_service", "port_prevalence"}
DEFAULT_SUMMARY = Path(__file__).resolve().parents[1] / "src/data/local_data/hospitals/global/public-data-tools.summary.json"


def _strings(values, limit=20):
    if not isinstance(values, list):
        return []
    return sorted({str(value).strip() for value in values if isinstance(value, str) and value.strip()})[:limit]


def _source_label(value):
    if not isinstance(value, str):
        return None
    value = value.strip()
    parsed = urlparse(value)
    if parsed.scheme == "https" and parsed.hostname:
        host = parsed.hostname.lower()
        label = SOURCE_LABELS.get(host)
        if not label:
            return None
        if host == "scans.io" and parsed.path.endswith("/lzr1.json.gz"):
            return "Scans.io LZR1 historical corpus"
        return label
    return TEXT_SOURCES.get(value.casefold())


def _license_label(value):
    if not isinstance(value, str):
        return None
    label = LICENSE_LABELS.get(value.strip().casefold())
    return label or "License terms require review; details omitted from map panel"


def _valid_timestamp(value):
    if not isinstance(value, str):
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def _valid_dataset_date(value):
    if not isinstance(value, str):
        return None
    candidate = value.strip()
    for form in ("%Y-%m-%d", "%Y-%m", "%Y"):
        try:
            datetime.strptime(candidate, form)
            return candidate
        except ValueError:
            continue
    return None


def sanitize_report(report: object) -> dict:
    if not isinstance(report, dict):
        raise ValueError("Report must be a JSON object")
    if report.get("tool") not in TOOLS:
        raise ValueError("Unknown public-data tool")
    if report.get("active_scans") is not False:
        raise ValueError("Only reports explicitly marked active_scans=false can be imported")
    status = report.get("status")
    if status not in STATUSES:
        raise ValueError("Unknown report status")
    generated = _valid_timestamp(report.get("generated_at"))
    if not generated:
        raise ValueError("Report requires generated_at")
    rows = report.get("rows")
    if not isinstance(rows, list):
        raise ValueError("Report rows must be a list")
    counts = report.get("counts") if isinstance(report.get("counts"), dict) else {}
    kinds = Counter(row.get("kind") if row.get("kind") in KINDS else "other" for row in rows if isinstance(row, dict))
    sources = []
    licenses = []
    observed = []
    certificate_valid_from = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        if isinstance(row.get("source"), str):
            label = _source_label(row["source"])
            if label:
                sources.append(label)
        if isinstance(row.get("license"), str):
            licenses.append(_license_label(row["license"]))
        observed_value = row.get("observed_at")
        valid_from_value = row.get("certificate_valid_from")
        # Older tool reports stored the certificate's not_before date in
        # observed_at. Keep it as validity metadata, never as observation time.
        if report["tool"] in {"amass", "spiderfoot", "shodan"} and row.get("kind") == "hostname":
            valid_from_value = valid_from_value or observed_value
            observed_value = None
        observed_at = _valid_timestamp(observed_value)
        valid_from = _valid_timestamp(valid_from_value)
        if observed_at:
            observed.append(observed_at)
        if valid_from:
            certificate_valid_from.append(valid_from)
    corpus = report.get("corpus") if isinstance(report.get("corpus"), dict) else {}
    corpus_meta = {}
    if isinstance(corpus.get("source"), str):
        corpus_source = _source_label(corpus["source"])
        if corpus_source:
            corpus_meta["source"] = corpus_source
    dataset_date = _valid_dataset_date(corpus.get("dataset_date"))
    if dataset_date:
        corpus_meta["dataset_date"] = dataset_date
    corpus_license = _license_label(corpus.get("license"))
    if corpus_license:
        corpus_meta["license"] = corpus_license
    if corpus_meta:
        sources.extend([corpus_meta["source"]] if "source" in corpus_meta else [])
        licenses.extend([corpus_meta["license"]] if "license" in corpus_meta else [])
    limitations = []
    unknown_limitations = False
    for limitation in report.get("limitations", []) if isinstance(report.get("limitations"), list) else []:
        key = limitation.casefold() if isinstance(limitation, str) else ""
        if key in LIMITATIONS:
            limitations.append(limitation)
        elif limitation:
            unknown_limitations = True
    if unknown_limitations:
        limitations.append("Additional limitations omitted; inspect the original report locally")
    issues = report.get("issues") if isinstance(report.get("issues"), list) else []
    evidence = report.get("evidence")
    source_fetches = []
    if isinstance(evidence, list):
        for item in evidence:
            if not isinstance(item, dict):
                continue
            parsed = urlparse(str(item.get("url", "")))
            host_key = parsed.hostname.lower() if parsed.scheme == "https" and parsed.hostname else ""
            host = SOURCE_LABELS.get(host_key, "unverified source")
            cache_state = item.get("cache")
            if cache_state not in {"network", "fresh", "stale_offline", "stale_fallback", "fixture"}:
                cache_state = "unknown"
            source_fetches.append({
                "source_host": host,
                "cache_state": cache_state,
                "fetched_at": item.get("fetched_at") if isinstance(item.get("fetched_at"), str) else None,
            })
    return {
        "tool": report["tool"],
        "status": status,
        "active_scans": False,
        "generated_at": generated,
        "imported_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "row_count": len(rows),
        "row_label": "port histogram bins" if report["tool"] == "masscan" else "historical observations" if report["tool"] == "nmap" else "records",
        "service_observation_count": counts.get("service_records", 0) if report["tool"] == "masscan" and isinstance(counts.get("service_records"), int) else None,
        "asn_port_histogram_bins": len(report.get("asn_port_histogram", [])) if isinstance(report.get("asn_port_histogram"), list) else 0,
        "records_by_kind": dict(sorted(kinds.items())),
        "counts": {str(k): v for k, v in counts.items() if k in {"input_records", "service_records", "excluded_records", "duplicate_records"} and isinstance(v, (int, float)) and not isinstance(v, bool)},
        "sources": _strings(sources),
        "licenses": _strings(licenses),
        "observed_at_range": [min(observed), max(observed)] if observed else [],
        "certificate_valid_from_range": [min(certificate_valid_from), max(certificate_valid_from)] if certificate_valid_from else [],
        "corpus": corpus_meta,
        "limitations": limitations,
        "issue_count": len(issues),
        "evidence_count": len(evidence) if isinstance(evidence, list) else 0,
        "source_fetches": source_fetches[:50],
    }


def atomic_write(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temporary = tempfile.mkstemp(prefix=path.name + ".", suffix=".tmp", dir=path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as stream:
            json.dump(payload, stream, ensure_ascii=False, indent=2, allow_nan=False)
            stream.write("\n")
        os.replace(temporary, path)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


def import_report(input_path: Path, summary_path: Path = DEFAULT_SUMMARY) -> dict:
    report = sanitize_report(json.loads(input_path.read_text(encoding="utf-8")))
    if summary_path.exists():
        current = json.loads(summary_path.read_text(encoding="utf-8"))
        if not isinstance(current, dict) or current.get("schema_version") != 1 or not isinstance(current.get("reports"), dict):
            raise ValueError("Existing summary has an unsupported shape; left unchanged")
        reports = dict(current["reports"])
    else:
        reports = {}
    reports[report["tool"]] = report
    payload = {
        "schema_version": 1,
        "source": "Sapphire public-data tools local report import",
        "generated_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "reports": {tool: reports[tool] for tool in sorted(reports) if tool in TOOLS},
        "map_geometry": "none; reports are non-spatial and must not be linked to facility locations",
    }
    atomic_write(summary_path, payload)
    return report


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("report", type=Path, help="Completed public_data_tools.py JSON output")
    parser.add_argument("--summary", type=Path, default=DEFAULT_SUMMARY, help="Local GEV summary destination")
    args = parser.parse_args(argv)
    record = import_report(args.report, args.summary)
    print(json.dumps({"tool": record["tool"], "status": record["status"], "rows": record["row_count"], "destination": str(args.summary)}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
