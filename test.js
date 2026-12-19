'use strict';
const assert = require('assert');
const { lintPlaywrightCode, scoreSuite } = require('./index.js');

const flakySpec = `
import { test, expect } from '@playwright/test';

test.only('checkout flow', async ({ page }) => {
  const password = "SuperSecretPassword123";
  page.goto('http://localhost:3000/checkout');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);
  await page.$('div > div > div:nth-child(2)');
  await page.click('#submit', { force: true });
  await page.pause();
});
`;

const res = lintPlaywrightCode(flakySpec, 'checkout.spec.ts');
const ids = new Set(res.findings.map(f => f.rule_id));
for (const expected of ['PW001', 'PW002', 'PW003', 'PW004', 'PW005', 'PW006', 'PW007', 'PW008', 'PW009', 'PW011']) {
  assert(ids.has(expected), `Missing expected rule ${expected}, got ${[...ids]}`);
}
assert(res.score < 50, `Expected low score, got ${res.score}`);

const cleanSpec = `
import { test, expect } from '@playwright/test';

test('checkout flow', async ({ page }) => {
  await page.goto('/checkout');
  await page.getByRole('button', { name: 'Pay now' }).click();
  await expect(page.getByText('Order confirmed')).toBeVisible();
});
`;
const clean = lintPlaywrightCode(cleanSpec, 'clean.spec.ts');
assert.strictEqual(clean.findings.length, 0, `Expected 0 findings, got ${JSON.stringify(clean.findings)}`);
assert.strictEqual(clean.score, 100);

const suite = scoreSuite([
  { filename: 'checkout.spec.ts', content: flakySpec },
  { filename: 'clean.spec.ts', content: cleanSpec }
]);
assert.strictEqual(suite.files_scanned, 2);
assert.strictEqual(suite.merge_gate, 'BLOCK_MERGE');

console.log('ALL TESTS PASSED:', { flakyFindings: res.counts, cleanScore: clean.score, gate: suite.merge_gate });
