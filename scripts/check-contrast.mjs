#!/usr/bin/env node
/**
 * Token Contrast Unit Test (S-RESP Section 4)
 * Reads :root (light) and .dark CSS custom properties directly from src/index.css
 * and asserts WCAG AA contrast ratios for every allowed text/background and
 * border/icon/disabled pair.
 *
 * Text pairs (>= 4.5:1):
 * - ink on bg | surface | surface-2 | primary-soft
 * - muted on bg | surface | surface-2
 * - on-primary on primary | danger
 * - gold-ink on bg | surface
 * - semantic color text (success, warning, danger, info) ONLY on its own soft bg
 *
 * Non-text UI / borders / icons / disabled states (>= 3.0:1):
 * - line on bg | surface | surface-2
 * - primary on bg | surface | surface-2
 * - muted on bg | surface | surface-2 (disabled text & placeholders)
 */

import fs from 'fs';
import path from 'path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const indexCssPath = path.join(rootDir, 'src', 'index.css');

function parseRgbTokens(block) {
  const tokens = {};
  for (const match of block.matchAll(/--([a-z0-9-]+):\s*(\d+)\s+(\d+)\s+(\d+)\s*;/g)) {
    tokens[match[1]] = [Number(match[2]), Number(match[3]), Number(match[4])];
  }
  return tokens;
}

function relativeLuminance([r, g, b]) {
  const [R, G, B] = [r, g, b].map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

function contrastRatio(c1, c2) {
  const l1 = relativeLuminance(c1);
  const l2 = relativeLuminance(c2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const css = fs.readFileSync(indexCssPath, 'utf8');
const rootMatch = css.match(/:root\s*\{([\s\S]*?)\n\}/);
const darkMatch = css.match(/\.dark\s*\{([\s\S]*?)\n\}/);

assert(rootMatch, 'Could not parse :root block in src/index.css');
assert(darkMatch, 'Could not parse .dark block in src/index.css');

const themes = {
  light: parseRgbTokens(rootMatch[1]),
  dark: parseRgbTokens(darkMatch[1]),
};

const TEXT_PAIRS = [
  ['ink', 'bg'],
  ['ink', 'surface'],
  ['ink', 'surface-2'],
  ['ink', 'primary-soft'],
  ['muted', 'bg'],
  ['muted', 'surface'],
  ['muted', 'surface-2'],
  ['on-primary', 'primary'],
  ['on-primary', 'danger'],
  ['gold-ink', 'bg'],
  ['gold-ink', 'surface'],
  ['success', 'success-soft'],
  ['warning', 'warning-soft'],
  ['danger', 'danger-soft'],
  ['info', 'info-soft'],
];

const UI_BORDER_ICON_PAIRS = [
  ['line', 'bg'],
  ['line', 'surface'],
  ['line', 'surface-2'],
  ['primary', 'bg'],
  ['primary', 'surface'],
  ['primary', 'surface-2'],
  ['muted', 'bg'],
  ['muted', 'surface'],
  ['muted', 'surface-2'],
];

const failures = [];
let checkedCount = 0;

for (const [themeName, tokens] of Object.entries(themes)) {
  for (const [fg, bg] of TEXT_PAIRS) {
    assert(tokens[fg], `Missing token --${fg} in ${themeName}`);
    assert(tokens[bg], `Missing token --${bg} in ${themeName}`);
    const r = contrastRatio(tokens[fg], tokens[bg]);
    checkedCount += 1;
    if (r < 4.5) {
      failures.push(`${themeName}: text ${fg} on ${bg} is ${r.toFixed(2)}:1 (< 4.5:1)`);
    }
  }

  for (const [fg, bg] of UI_BORDER_ICON_PAIRS) {
    assert(tokens[fg], `Missing token --${fg} in ${themeName}`);
    assert(tokens[bg], `Missing token --${bg} in ${themeName}`);
    const r = contrastRatio(tokens[fg], tokens[bg]);
    checkedCount += 1;
    if (r < 3.0) {
      failures.push(`${themeName}: border/icon ${fg} on ${bg} is ${r.toFixed(2)}:1 (< 3.0:1)`);
    }
  }
}

if (failures.length > 0) {
  console.error('\n❌ [check:contrast] Contrast failures found:\n');
  for (const msg of failures) console.error('  - ' + msg);
  process.exit(1);
}

console.log(`✅ [check:contrast] All ${checkedCount} token contrast pairs passed (light & dark).`);
