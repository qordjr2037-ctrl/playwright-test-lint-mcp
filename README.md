# Playwright Test Lint MCP (TestFoundry)

> **[Try Free Online Playwright Flaky Test Linter (5-Second Browser Audit)](https://qordjr2037-ctrl.github.io/playwright-test-lint-mcp/)** — paste any `*.spec.ts` to catch 12 flakiness & brittle-selector anti-patterns locally, or [get 5 free Playwright smoke tests for your URL](https://4eok.185.8.106.224.sslip.io/h/K101?utm_source=github-readme).

Zero-dependency local stdio **MCP server** & **CLI** that audits Playwright and Cypress E2E test specs against **12 flakiness, fragile-selector, and CI reliability rules** — returning line-level findings, stability scores (0–100), and concrete auto-waiting locator fixes.

- **Free Online Linter (No Install)**: https://qordjr2037-ctrl.github.io/playwright-test-lint-mcp/
- **MCP Bundle (`.mcpb`)**: Download `playwright-test-lint-mcp-1.0.0.mcpb` from [Releases](https://github.com/qordjr2037-ctrl/playwright-test-lint-mcp/releases) for 1-click install in Claude Desktop / Cursor / Windsurf.
- **Official MCP Registry**: `io.github.qordjr2037-ctrl/playwright-test-lint-mcp`

## 12 Rules Checked

| Rule | Severity | Anti-Pattern | Recommended Fix |
|---|---|---|---|
| `PW001` | HIGH | `waitForTimeout()` / `cy.wait(ms)` hardcoded sleep | `await expect(locator).toBeVisible()` / `waitForResponse()` |
| `PW002` | HIGH | `networkidle` wait | Wait for specific DOM element or API response |
| `PW003` | HIGH | `test.only` / `describe.only` left in spec | Remove `.only` so CI runs the full suite |
| `PW004` | HIGH | Unawaited `page.*` action or `expect()` assertion | Add `await` to eliminate race conditions |
| `PW005` | HIGH | Hardcoded password / API key in spec | Read from `process.env.*` / CI secrets |
| `PW006` | MEDIUM | `{ force: true }` bypassing actionability | Fix overlays/animations instead of forcing clicks |
| `PW007` | MEDIUM | Fragile `nth-child` / XPath / deep CSS chain | Use `getByRole`, `getByLabel`, `getByTestId` |
| `PW008` | MEDIUM | Legacy `page.$()` / `waitForSelector()` | Migrate to auto-retrying `page.locator()` |
| `PW009` | MEDIUM | Hardcoded `localhost` / `127.0.0.1` URL | Configure `baseURL` in `playwright.config.ts` |
| `PW010` | MEDIUM | `test.skip()` / `test.fixme()` | Track and re-enable skipped coverage |
| `PW011` | LOW | `page.pause()` / `slowMo` debug hook | Remove debug hooks before commit |
| `PW012` | LOW | Test block missing `expect()` / `assert` | Add web-first assertions |

## MCP Tools

- `lint_playwright_test({ code, filename? })` — Lints a single spec file and returns structured findings + stability score.
- `score_e2e_flakiness_suite({ files: [{ filename, content }] })` — Audits a suite and returns a CI merge gate (`PASS` / `WARN_FLAKY` / `BLOCK_MERGE`).

## Quick Start

```bash
# Run as MCP stdio server
node index.js

# Run as CLI on a spec file
node index.js --file tests/checkout.spec.ts
```

## Automate Self-Healing E2E Suites

Want an autonomous AI QA team that generates, heals, and runs unlimited Playwright regressions on every PR? Try [TestFoundry](https://4eok.185.8.106.224.sslip.io/h/K101?utm_source=playwright-test-lint-mcp).
