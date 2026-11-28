#!/usr/bin/env node
/**
 * CareGap AI Harness Checker (zero-network, deterministic, <2s).
 * Verifies core globe, Telegraph spend-cap, and git .env hygiene invariants.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');

const GLOBE_JS = path.join(REPO_ROOT, 'public', 'maplibre', 'globe.js');
const TELEGRAPH_JS = path.join(REPO_ROOT, 'server', 'providers', 'telegraph.js');

const results = [];

function record(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail });
}

function readText(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

// 1. public/maplibre/globe.js passes `node --check`
try {
  execFileSync(process.execPath, ['--check', GLOBE_JS], {
    cwd: REPO_ROOT,
    stdio: 'pipe',
  });
  record('globe.js syntax (node --check)', true, 'Syntax OK');
} catch (err) {
  record(
    'globe.js syntax (node --check)',
    false,
    (err?.stderr?.toString('utf8') || err?.message || 'Syntax check failed').trim().split('\n')[0],
  );
}

// 2 & 3. globe.js invariants (zoom-9 cutoff, "Not reported" fallback, API wiring)
let globeSrc = '';
try {
  globeSrc = readText(GLOBE_JS);

  const hasCutoff9 =
    /\bMARKER_CUTOFF_ZOOM\s*=\s*9\b/.test(globeSrc) ||
    /minzoom\s*:\s*9\b/.test(globeSrc);
  const hasClusterMaxZoom8 =
    /clusterMaxZoom\s*:\s*(?:8\b|MARKER_CUTOFF_ZOOM\s*-\s*1\b)/.test(globeSrc);
  record(
    'globe.js zoom-9 icon cutoff',
    hasClusterMaxZoom8 && hasCutoff9,
    hasClusterMaxZoom8 && hasCutoff9
      ? 'MARKER_CUTOFF_ZOOM=9 & clusterMaxZoom=8 (MARKER_CUTOFF_ZOOM-1)'
      : `clusterMaxZoom8=${hasClusterMaxZoom8}, cutoff9=${hasCutoff9}`,
  );

  const hasNotReported = globeSrc.includes('Not reported');
  record(
    'globe.js "Not reported" fallback',
    hasNotReported,
    hasNotReported ? '"Not reported" fallback present' : 'Missing "Not reported" fallback',
  );

  const requiredApis = [
    '/api/aviation/medevac',
    '/api/air-quality/smoke',
    '/api/telegraph/verify-fire',
  ];
  const missingApis = requiredApis.filter((ep) => !globeSrc.includes(ep));
  record(
    'globe.js API endpoint wiring',
    missingApis.length === 0,
    missingApis.length === 0
      ? 'All 3 CareGap/Telegraph endpoints wired'
      : `Missing: ${missingApis.join(', ')}`,
  );
} catch (err) {
  record('globe.js read', false, err?.message || 'Unable to read globe.js');
}

// 4. server/providers/telegraph.js exists and enforces hard spend caps
try {
  if (!fs.existsSync(TELEGRAPH_JS)) {
    record('telegraph.js hard spend caps', false, 'File missing');
  } else {
    const tgSrc = readText(TELEGRAPH_JS);
    const hasHardConst = /\bHARD\s*=\s*\{[^}]*perPayment[^}]*perClick[^}]*daily[^}]*\}/.test(tgSrc);
    const hasClamp = /Math\.min\([^;]*\bhard\b[^;]*\)/.test(tgSrc);
    const hasGuards =
      /caps\.perClick/.test(tgSrc) &&
      /caps\.daily/.test(tgSrc) &&
      /caps\.perPayment/.test(tgSrc);
    const ok = hasHardConst && hasClamp && hasGuards;
    record(
      'telegraph.js hard spend caps',
      ok,
      ok
        ? 'HARD ceilings + Math.min clamp + perPayment/perClick/daily guards'
        : `hardConst=${hasHardConst}, clamp=${hasClamp}, guards=${hasGuards}`,
    );
  }
} catch (err) {
  record('telegraph.js hard spend caps', false, err?.message || 'Unable to read telegraph.js');
}

// 5. No .env files tracked or staged in git (only .env.example allowed)
try {
  const tracked = execFileSync('git', ['ls-files', '--', '.env*'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const staged = execFileSync('git', ['diff', '--cached', '--name-only', '--', '.env*'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const allEnvFiles = [...new Set([...tracked, ...staged])];
  const disallowed = allEnvFiles.filter((f) => path.basename(f) !== '.env.example');
  record(
    'git .env* secret hygiene',
    disallowed.length === 0,
    disallowed.length === 0
      ? `Clean (${allEnvFiles.join(', ') || 'none'})`
      : `Disallowed .env files tracked/staged: ${disallowed.join(', ')}`,
  );
} catch (err) {
  record(
    'git .env* secret hygiene',
    false,
    (err?.stderr?.toString('utf8') || err?.message || 'git ls-files failed').trim().split('\n')[0],
  );
}

// Print crisp PASS/FAIL summary table
const nameWidth = Math.max(30, ...results.map((r) => r.name.length));
const header = `${'CHECK'.padEnd(nameWidth)} | STATUS | DETAIL`;
const sep = `${'-'.repeat(nameWidth)}-+-${'-'.repeat(6)}-+-${'-'.repeat(40)}`;
console.log(header);
console.log(sep);
for (const r of results) {
  const status = r.ok ? 'PASS  ' : 'FAIL  ';
  console.log(`${r.name.padEnd(nameWidth)} | ${status} | ${r.detail}`);
}

const allPassed = results.every((r) => r.ok);
process.exit(allPassed ? 0 : 1);
