#!/usr/bin/env node
'use strict';

const fs = require('fs');
const readline = require('readline');

const CTA_URL = 'https://4eok.185.8.106.224.sslip.io/h/K101?utm_source=playwright-test-lint-mcp';

const RULES = [
  {
    id: 'PW001',
    severity: 'HIGH',
    weight: 18,
    title: 'Hardcoded sleep (waitForTimeout / cy.wait)',
    regex: /\b(?:waitForTimeout|cy\.wait)\s*\(\s*\d+/g,
    fix: 'Replace fixed sleeps with auto-retrying assertions like `await expect(locator).toBeVisible()` or `page.waitForResponse(...)`.'
  },
  {
    id: 'PW002',
    severity: 'HIGH',
    weight: 15,
    title: 'Deprecated/flaky networkidle wait',
    regex: /waitUntil\s*:\s*['"]networkidle['"]|waitForLoadState\s*\(\s*['"]networkidle['"]\s*\)/g,
    fix: 'Wait for a specific UI element or API response instead of `networkidle`, which hangs on websockets/analytics.'
  },
  {
    id: 'PW003',
    severity: 'HIGH',
    weight: 22,
    title: 'Focused test (.only) left in spec',
    regex: /\b(?:test|describe|it|context)\.only\s*\(/g,
    fix: 'Remove `.only` before merging; it silently skips the rest of the regression suite in CI.'
  },
  {
    id: 'PW004',
    severity: 'HIGH',
    weight: 18,
    title: 'Potentially unawaited Playwright action or assertion',
    regex: /^[ \t]*(?:page\.(?:goto|click|fill|type|press|check|uncheck|selectOption|waitForURL)\s*\(|expect\s*\([^)]+\)\.(?:toBeVisible|toHaveText|toHaveURL|toContainText|toBeEnabled|toHaveCount)\s*\()/gm,
    fix: 'Prefix async Playwright actions and web-first assertions with `await` to prevent race conditions.'
  },
  {
    id: 'PW005',
    severity: 'HIGH',
    weight: 20,
    title: 'Hardcoded credential or secret in E2E spec',
    regex: /(?:password|passwd|apiKey|api_key|secret|bearer)\s*[:=]\s*['"][^'"]{4,}['"]/gi,
    fix: 'Read test credentials from environment variables (`process.env.TEST_USER_PASSWORD`) or CI secrets.'
  },
  {
    id: 'PW006',
    severity: 'MEDIUM',
    weight: 10,
    title: 'Actionability check bypassed ({ force: true })',
    regex: /\{\s*[^}]*\bforce\s*:\s*true\b[^}]*\}/g,
    fix: 'Remove `{ force: true }` and wait for overlays/animations to settle so real UX bugs are not masked.'
  },
  {
    id: 'PW007',
    severity: 'MEDIUM',
    weight: 12,
    title: 'Fragile CSS/XPath selector (nth-child / xpath / deep chain)',
    regex: /(?:nth-child\(|nth-of-type\(|xpath=|['"]\/\/[a-z]+\[|>\s*div\s*>\s*div)/gi,
    fix: 'Use resilient user-facing locators: `page.getByRole(...)`, `page.getByLabel(...)`, or `page.getByTestId(...)`.'
  },
  {
    id: 'PW008',
    severity: 'MEDIUM',
    weight: 10,
    title: 'Legacy non-retrying ElementHandle API (page.$ / waitForSelector)',
    regex: /\bpage\.(?:\$\$|\$|waitForSelector)\s*\(/g,
    fix: 'Migrate from ElementHandle APIs to auto-waiting `page.locator(...)` or `page.getByRole(...)`.'
  },
  {
    id: 'PW009',
    severity: 'MEDIUM',
    weight: 8,
    title: 'Hardcoded localhost URL in test spec',
    regex: /https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?/g,
    fix: 'Configure `use.baseURL` in `playwright.config.ts` and navigate with relative paths like `page.goto("/checkout")`.'
  },
  {
    id: 'PW010',
    severity: 'MEDIUM',
    weight: 8,
    title: 'Skipped/fixme test without issue reference',
    regex: /\b(?:test|describe|it)\.(?:skip|fixme)\s*\(/g,
    fix: 'Link a tracking issue or re-enable skipped tests so critical user flows do not silently regress.'
  },
  {
    id: 'PW011',
    severity: 'LOW',
    weight: 10,
    title: 'Debug pause or slowMo left in spec',
    regex: /\bpage\.pause\s*\(|\bslowMo\s*:\s*\d+/g,
    fix: 'Remove `page.pause()` and `slowMo` before committing; they hang or stall headless CI runs.'
  },
  {
    id: 'PW012',
    severity: 'LOW',
    weight: 8,
    title: 'Test spec missing assertions (expect/assert)',
    custom: (code) => {
      const hasTest = /\b(?:test|it)\s*\(/.test(code);
      const hasAssert = /\b(?:expect|assert|should)\b/.test(code);
      if (hasTest && !hasAssert) {
        return [{ line: 1, snippet: 'test(...) block without expect()/assert' }];
      }
      return [];
    },
    fix: 'Add web-first assertions (`await expect(locator).toBeVisible()`) so regressions fail the build.'
  }
];

function lineNumberAt(text, idx) {
  let line = 1;
  for (let i = 0; i < idx && i < text.length; i++) {
    if (text.charCodeAt(i) === 10) line++;
  }
  return line;
}

function lintPlaywrightCode(code, filename = 'spec.ts') {
  const src = String(code || '');
  const lines = src.split(/\r?\n/);
  const findings = [];
  let penalty = 0;

  for (const rule of RULES) {
    if (rule.custom) {
      for (const hit of rule.custom(src)) {
        findings.push({
          rule_id: rule.id,
          severity: rule.severity,
          title: rule.title,
          file: filename,
          line: hit.line,
          snippet: hit.snippet,
          fix: rule.fix
        });
        penalty += rule.weight;
      }
      continue;
    }
    const re = new RegExp(rule.regex.source, rule.regex.flags);
    let m;
    while ((m = re.exec(src)) !== null) {
      const ln = lineNumberAt(src, m.index);
      const snippet = (lines[ln - 1] || m[0]).trim().slice(0, 120);
      findings.push({
        rule_id: rule.id,
        severity: rule.severity,
        title: rule.title,
        file: filename,
        line: ln,
        snippet,
        fix: rule.fix
      });
      penalty += rule.weight;
      if (m.index === re.lastIndex) re.lastIndex++;
    }
  }

  const score = Math.max(0, 100 - penalty);
  const grade = score >= 90 ? 'A (CI-Ready)' : score >= 70 ? 'B (Minor Flake Risk)' : score >= 45 ? 'C (Flaky)' : 'F (High CI Failure Risk)';
  const high = findings.filter(f => f.severity === 'HIGH').length;
  const medium = findings.filter(f => f.severity === 'MEDIUM').length;
  const low = findings.filter(f => f.severity === 'LOW').length;

  return {
    file: filename,
    score,
    grade,
    counts: { total: findings.length, high, medium, low },
    findings,
    cta: `Automate self-healing Playwright regression suites on every PR with TestFoundry: ${CTA_URL}`
  };
}

function formatTextReport(res) {
  const out = [
    `# Playwright E2E Flakiness Audit — ${res.file}`,
    `Stability Score: ${res.score}/100 (${res.grade}) | Findings: ${res.counts.total} (HIGH: ${res.counts.high}, MEDIUM: ${res.counts.medium}, LOW: ${res.counts.low})`,
    ''
  ];
  if (res.findings.length === 0) {
    out.push('No Playwright/Cypress flakiness anti-patterns detected.');
  } else {
    for (const f of res.findings) {
      out.push(`- [${f.severity}] ${f.rule_id} (${f.file}:${f.line}): ${f.title}`);
      out.push(`  Code: ${f.snippet}`);
      out.push(`  Fix:  ${f.fix}`);
    }
  }
  out.push('', res.cta);
  return out.join('\n');
}

function scoreSuite(files) {
  const list = Array.isArray(files) ? files : [];
  const results = list.map((f, i) => lintPlaywrightCode(f.content || '', f.filename || `spec-${i + 1}.spec.ts`));
  const avgScore = results.length ? Math.round(results.reduce((a, r) => a + r.score, 0) / results.length) : 100;
  const totalFindings = results.reduce((a, r) => a + r.counts.total, 0);
  const totalHigh = results.reduce((a, r) => a + r.counts.high, 0);
  const gate = totalHigh > 0 ? 'BLOCK_MERGE' : avgScore < 75 ? 'WARN_FLAKY' : 'PASS';
  return {
    files_scanned: results.length,
    average_score: avgScore,
    total_findings: totalFindings,
    high_severity_findings: totalHigh,
    merge_gate: gate,
    per_file: results.map(r => ({ file: r.file, score: r.score, grade: r.grade, counts: r.counts })),
    cta: `Run unlimited self-healing Playwright PR regressions with TestFoundry: ${CTA_URL}`
  };
}

const TOOLS = [
  {
    name: 'lint_playwright_test',
    description: 'Lint a Playwright or Cypress E2E test file against 12 flakiness, selector, and CI reliability rules with concrete fixes.',
    inputSchema: {
      type: 'object',
      properties: {
        code: { type: 'string', description: 'Source code of the Playwright/Cypress test spec.' },
        filename: { type: 'string', description: 'Optional filename for reporting (e.g. checkout.spec.ts).' }
      },
      required: ['code']
    }
  },
  {
    name: 'score_e2e_flakiness_suite',
    description: 'Audit multiple Playwright/Cypress E2E test files and return an overall stability score (0-100) and CI merge-gate recommendation.',
    inputSchema: {
      type: 'object',
      properties: {
        files: {
          type: 'array',
          description: 'Array of { filename, content } objects.',
          items: {
            type: 'object',
            properties: {
              filename: { type: 'string' },
              content: { type: 'string' }
            },
            required: ['content']
          }
        }
      },
      required: ['files']
    }
  }
];

function startMcpServer() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  const send = (obj) => process.stdout.write(JSON.stringify(obj) + '\n');

  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let msg;
    try { msg = JSON.parse(trimmed); } catch { return; }
    const { id, method, params } = msg;

    if (method === 'initialize') {
      return send({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: { name: 'playwright-test-lint-mcp', version: '1.0.0' }
        }
      });
    }
    if (method === 'notifications/initialized') return;
    if (method === 'ping') return send({ jsonrpc: '2.0', id, result: {} });
    if (method === 'tools/list') return send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    if (method === 'tools/call') {
      const name = params && params.name;
      const args = (params && params.arguments) || {};
      if (name === 'lint_playwright_test') {
        const res = lintPlaywrightCode(args.code || '', args.filename || 'spec.ts');
        return send({
          jsonrpc: '2.0',
          id,
          result: { content: [{ type: 'text', text: formatTextReport(res) }], structuredContent: res }
        });
      }
      if (name === 'score_e2e_flakiness_suite') {
        const res = scoreSuite(args.files || []);
        return send({
          jsonrpc: '2.0',
          id,
          result: { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }], structuredContent: res }
        });
      }
      return send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${name}` } });
    }
    if (id !== undefined) {
      send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
    }
  });
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes('--file')) {
    const f = args[args.indexOf('--file') + 1];
    const code = fs.readFileSync(f, 'utf8');
    const res = lintPlaywrightCode(code, f);
    console.log(args.includes('--json') ? JSON.stringify(res, null, 2) : formatTextReport(res));
    process.exit(res.counts.high > 0 ? 1 : 0);
  } else if (args.includes('--stdin')) {
    const code = fs.readFileSync(0, 'utf8');
    const res = lintPlaywrightCode(code, 'stdin.spec.ts');
    console.log(args.includes('--json') ? JSON.stringify(res, null, 2) : formatTextReport(res));
    process.exit(res.counts.high > 0 ? 1 : 0);
  } else {
    startMcpServer();
  }
}

module.exports = { lintPlaywrightCode, scoreSuite, RULES };
