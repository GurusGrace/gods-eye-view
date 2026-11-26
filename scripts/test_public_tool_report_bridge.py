import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

MODULE_PATH = Path(__file__).with_name("import_public_tool_report.py")
SPEC = importlib.util.spec_from_file_location("public_tool_report_bridge", MODULE_PATH)
bridge = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(bridge)


def sample(tool="shodan"):
    return {
        "schema_version": "1.0",
        "tool": tool,
        "generated_at": "2026-10-13T10:00:00Z",
        "active_scans": False,
        "seed": "example.invalid",
        "status": "PARTIAL",
        "rows": [
            {"kind": "hostname", "hostname": "private.example.invalid", "ip": "192.0.2.1",
             "source": "Cert Spotter public CT", "observed_at": "2026-10-01",
             "certificate_valid_from": "2020-08-01T00:00:00Z",
             "license": "Review terms", "confidence": "published_observation"},
            {"kind": "asn_registry", "asn": "AS64500", "source": "https://rdap.org/domain/private.example.invalid",
             "license": "Review terms"},
        ],
        "evidence": [{"url": "https://api.certspotter.com/v1/issuances?domain=private.example.invalid&key=should-not-copy",
                      "cache": "network", "fetched_at": "2026-10-13T10:00:00Z"}],
        "limitations": ["Historical/published data only"],
        "issues": [],
    }


class PublicToolBridgeTests(unittest.TestCase):
    def test_sanitized_summary_keeps_provenance_but_not_host_identifiers(self):
        report = bridge.sanitize_report(sample())
        encoded = json.dumps(report)
        self.assertEqual(report["tool"], "shodan")
        self.assertEqual(report["row_count"], 2)
        self.assertEqual(report["observed_at_range"], [])
        self.assertEqual(report["certificate_valid_from_range"], ["2020-08-01T00:00:00Z", "2020-08-01T00:00:00Z"])
        self.assertIn("Cert Spotter public CT", report["sources"])
        self.assertIn("License terms require review; details omitted from map panel", report["licenses"])
        self.assertNotIn("private.example.invalid", encoded)
        self.assertEqual(report["sources"][-1], "RDAP public registry")
        self.assertNotIn("192.0.2.1", encoded)
        self.assertNotIn("should-not-copy", encoded)
        self.assertNotIn("private.example.invalid", encoded)
        self.assertEqual(report["source_fetches"][0]["source_host"], "Cert Spotter public CT")
        self.assertEqual(report["source_fetches"][0]["cache_state"], "network")
        self.assertFalse(report["active_scans"])

    def test_unknown_free_form_fields_are_not_persisted(self):
        value = sample()
        value["rows"][0].update({
            "kind": "credential=secret-kind",
            "source": "C:\\Users\\private\\export.json",
            "license": "key=secret-license",
            "observed_at": "private.example.invalid",
        })
        value["limitations"] = ["private.example.invalid token=secret-token"]
        value["evidence"] = [{"url": "https://private.example.invalid/path?token=secret", "cache": "network"}]
        encoded = json.dumps(bridge.sanitize_report(value))
        for private in ("private.example.invalid", "secret-kind", "secret-license", "secret-token", "secret"):
            self.assertNotIn(private, encoded)

    def test_import_merges_latest_report_per_tool_atomically(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            summary = root / "reports.json"
            first = root / "first.json"
            second = root / "second.json"
            first.write_text(json.dumps(sample("shodan")), encoding="utf-8")
            second.write_text(json.dumps(sample("masscan")), encoding="utf-8")
            bridge.import_report(first, summary)
            bridge.import_report(second, summary)
            saved = json.loads(summary.read_text(encoding="utf-8"))
            self.assertEqual(set(saved["reports"]), {"masscan", "shodan"})
            self.assertEqual(saved["reports"]["masscan"]["tool"], "masscan")
            self.assertEqual(saved["reports"]["masscan"]["row_label"], "port histogram bins")
            self.assertIn("non-spatial", saved["map_geometry"])
            self.assertFalse(list(root.glob("*.tmp")))

    def test_rejects_active_or_unknown_reports(self):
        active = sample()
        active["active_scans"] = True
        with self.assertRaises(ValueError):
            bridge.sanitize_report(active)
        unknown = sample("unknown-tool")
        with self.assertRaises(ValueError):
            bridge.sanitize_report(unknown)

    def test_legacy_certificate_not_before_is_not_reported_as_observed_time(self):
        legacy = sample("amass")
        legacy["rows"][0].pop("certificate_valid_from")
        legacy["rows"][0]["observed_at"] = "2020-08-01T00:00:00Z"
        report = bridge.sanitize_report(legacy)
        self.assertEqual(report["observed_at_range"], [])
        self.assertEqual(report["certificate_valid_from_range"], ["2020-08-01T00:00:00Z", "2020-08-01T00:00:00Z"])

    def test_rejects_existing_unrecognized_summary_without_overwriting(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            bad = root / "existing.json"
            bad.write_text('{"schema_version":99,"reports":{}}', encoding="utf-8")
            before = bad.read_bytes()
            report = root / "report.json"
            report.write_text(json.dumps(sample()), encoding="utf-8")
            with self.assertRaises(ValueError):
                bridge.import_report(report, bad)
            self.assertEqual(bad.read_bytes(), before)


if __name__ == "__main__":
    unittest.main()
