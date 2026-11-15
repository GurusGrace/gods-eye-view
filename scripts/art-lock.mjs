#!/usr/bin/env node
/**
 * art-lock — proves the approved 3D marker artwork is intact.
 *
 * Why this exists: the animation work kept regressing because a whole-file
 * rewrite could silently land short (a truncated checkpoint), which dropped
 * marker kinds and swapped approved renders for placeholders. Nothing detected
 * it, so the next turn "restored the approved build" and the cycle repeated.
 *
 * This is the detection step. It checks the asset set the app actually renders:
 *   1. every URL declared in markerRasterAssets.js resolves to a real file
 *   2. every file is a complete PNG (signature + IEND), never a truncated stub
 *   3. sha256 matches the lockfile, so art cannot be silently replaced
 *   4. the module still exports its full surface and maps every layer kind
 *
 * Usage:
 *   node scripts/art-lock.mjs            verify (fails on any drift)
 *   node scripts/art-lock.mjs --write    re-bless the current art as approved
 *
 * Run this BEFORE and AFTER anything that touches motion. Smoothing must never
 * be paid for with artwork; if this fails, the change is wrong, not the lock.
 */
import { readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "..");
const modulePath = join(repo, "src/caregap/markerRasterAssets.js");
const lockPath = join(repo, "src/caregap/marker-assets/3d/art.lock.json");

const REQUIRED_EXPORTS = [
  "markerRasterSprite",
  "hazardArtUrl",
  "hazardRasterKind",
  "prepareMarkerRaster",
  "prepareAllMarkerRasters",
];
const REQUIRED_KINDS = [
  "local-hospitals",
  "local-caregap",
  "local-caregap-hazard",
  "local-firms",
];

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const write = process.argv.includes("--write");

const problems = [];
const source = readFileSync(modulePath, "utf8");

// 1. declared artwork
const declared = [...source.matchAll(/new URL\(\s*["']([^"']+)["']\s*,\s*import\.meta\.url\s*\)/g)]
  .map((m) => m[1]);
if (declared.length === 0) problems.push("markerRasterAssets.js declares no artwork URLs — file is truncated");

// 2. module surface
for (const name of REQUIRED_EXPORTS) {
  if (!new RegExp(`export\\s+(?:async\\s+)?function\\s+${name}\\b`).test(source)) {
    problems.push(`missing export: ${name}`);
  }
}
for (const kind of REQUIRED_KINDS) {
  if (!source.includes(`'${kind}'`) && !source.includes(`"${kind}"`)) {
    problems.push(`missing layer kind mapping: ${kind}`);
  }
}

// 3. integrity of every declared asset
const entries = {};
for (const rel of declared) {
  const file = resolve(dirname(modulePath), rel);
  if (!existsSync(file)) {
    problems.push(`missing asset: ${rel}`);
    continue;
  }
  const bytes = readFileSync(file);
  if (bytes.length < 1024) {
    problems.push(`suspiciously small asset: ${rel} (${bytes.length} bytes)`);
  }
  if (!bytes.subarray(0, 8).equals(PNG_SIG)) {
    problems.push(`not a PNG: ${rel}`);
    continue;
  }
  if (bytes.subarray(-8, -4).toString("latin1") !== "IEND") {
    problems.push(`TRUNCATED PNG (no IEND): ${rel} (${bytes.length} bytes)`);
  }
  entries[rel] = {
    bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
}

// 4. compare against the blessed set
let lock = null;
if (existsSync(lockPath)) {
  lock = JSON.parse(readFileSync(lockPath, "utf8"));
}

if (!lock) {
  if (!write) {
    problems.push(`no lockfile yet at ${lockPath} — run with --write to bless current art`);
  }
} else {
  for (const [rel, meta] of Object.entries(lock.assets ?? {})) {
    if (!entries[rel]) {
      problems.push(`approved asset no longer referenced: ${rel}`);
      continue;
    }
    if (entries[rel].sha256 !== meta.sha256) {
      problems.push(
        `asset changed: ${rel} (approved ${meta.bytes}B ${meta.sha256.slice(0, 12)} -> now ${entries[rel].bytes}B ${entries[rel].sha256.slice(0, 12)})`,
      );
    }
  }
  for (const rel of Object.keys(entries)) {
    if (!lock.assets?.[rel]) problems.push(`new unapproved asset: ${rel}`);
  }
}

if (write && problems.length === 0) {
  writeFileSync(
    lockPath,
    JSON.stringify(
      { note: "Approved 3D marker art. Regenerate only with owner sign-off.", assets: entries },
      null,
      2,
    ) + "\n",
  );
  console.log(`art-lock: blessed ${Object.keys(entries).length} assets -> ${lockPath}`);
  process.exit(0);
}

if (problems.length > 0) {
  console.error(`art-lock: FAIL (${problems.length} problem${problems.length === 1 ? "" : "s"})`);
  for (const p of problems) console.error(`  - ${p}`);
  console.error("\nThis is the regression the animation work kept shipping. Fix the art, not the lock.");
  process.exit(1);
}

console.log(`art-lock: OK — ${Object.keys(entries).length} approved 3D assets intact`);
for (const [rel, meta] of Object.entries(entries)) {
  console.log(`  ${meta.sha256.slice(0, 12)}  ${String(meta.bytes).padStart(7)}B  ${rel}`);
}
