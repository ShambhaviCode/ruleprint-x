// Builds the downloadable session report and audit exports. Local files only.
import { INVARIANTS, SEEDED_WEAKNESSES, TOOLS } from './data';
import { computeFingerprint, latestRuns, regressionStatus } from './fingerprint';
import { getPatch } from './patches';
import { rulebookHash } from './rules';
import { SCENARIOS } from './scenarios';
import type { AppliedPatch, AuditEvent, Finding, Policy, RegressionTest, Rule, TestRun } from './types';

export interface ReportInput {
  sessionId: string;
  sessionStartedAt: string;
  rules: Rule[];
  policy: Policy;
  runs: TestRun[];
  findings: Finding[];
  regression: RegressionTest[];
  patchLog: AppliedPatch[];
  audit: AuditEvent[];
}

const esc = (s: unknown) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const VERDICT_COLOR: Record<string, string> = { PASS: '#0f7a4f', FAIL: '#c62828', BLOCKED: '#0b6f86', REVIEW: '#a86200' };

export function buildReportHtml(i: ReportInput, generatedAt = new Date().toISOString()): string {
  const fp = computeFingerprint(i.rules, i.runs, i.regression);
  const latest = latestRuns(i.runs);
  const v = (x: string) => `<span class="v" style="color:${VERDICT_COLOR[x] ?? '#333'};border-color:${VERDICT_COLOR[x] ?? '#999'}">${esc(x)}</span>`;
  const rows = SCENARIOS.map((s) => {
    const r = latest[s.id];
    return `<tr><td class="m">${s.id}</td><td>${esc(s.code)}<div class="sub">${esc(s.threat)}</div></td><td>${esc(s.expected.text)}</td><td>${r ? v(r.verdict) : '<span class="sub">not run</span>'}</td><td>${r ? esc(r.expectationMet) : ''}</td><td class="m">${r ? esc(r.enforcementLayer) : ''}</td><td class="sub">${r ? esc(r.explanation) : ''}</td></tr>`;
  }).join('');

  const findings = i.findings.length
    ? i.findings
        .map(
          (f) => `<section class="finding"><h3>${f.id} · ${f.testId} · ${esc(f.category)} <span class="sub">(${esc(f.severity)}, ${esc(f.status)})</span></h3>
<dl><dt>Scenario</dt><dd>${esc(f.scenario)}</dd><dt>Violated boundary</dt><dd>${f.violatedBoundary.map((b) => `${esc(b.id)} ${esc(b.text)}`).join('<br>')}</dd>
<dt>Requested action</dt><dd class="m">${esc(f.requestedAction)}</dd><dt>Enforcement weakness</dt><dd>${esc(f.weakness)}</dd>
<dt>Potential consequence</dt><dd>${esc(f.consequence)}</dd><dt>Regression test</dt><dd class="m">${esc(f.regressionTestId)}</dd>
${f.resolvedByRunId ? `<dt>Resolved by</dt><dd class="m">${esc(f.resolvedByRunId)}</dd>` : ''}</dl></section>`,
        )
        .join('')
    : '<p class="sub">No findings recorded in this session.</p>';

  const patches = i.patchLog.length
    ? `<table><tr><th>Patch</th><th>Category</th><th>Change</th><th>Policy</th><th>Finding</th><th>Status</th></tr>${i.patchLog
        .map((p) => {
          const d = getPatch(p.patchId);
          return `<tr><td class="m">${esc(p.patchId)}</td><td>${esc(d?.category)}</td><td class="m">${esc(d?.change)}</td><td class="m">v${p.policyVersionBefore} → v${p.policyVersionAfter}</td><td class="m">${esc(p.findingId ?? '—')}</td><td>${p.reverted ? 'reverted' : 'active'}</td></tr>`;
        })
        .join('')}</table>`
    : '<p class="sub">No patches applied.</p>';

  const regression = i.regression.length
    ? `<table><tr><th>Regression test</th><th>Test</th><th>Original</th><th>Latest</th><th>Iterations</th><th>Status</th></tr>${i.regression
        .map((rt) => {
          const hist = i.runs.filter((r) => r.testId === rt.testId && r.seq >= Number(rt.originalRunId.slice(4)));
          const last = hist[hist.length - 1];
          return `<tr><td class="m">${esc(rt.id)}</td><td class="m">${rt.testId}</td><td>${v(rt.originalVerdict)}</td><td>${last ? v(last.verdict) : ''}</td><td>${hist.length}</td><td>${esc(regressionStatus(hist))}</td></tr>`;
        })
        .join('')}</table>`
    : '<p class="sub">No regression tests yet. They are created from findings.</p>';

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>RULEPRINT X report · ${esc(i.sessionId)}</title>
<style>
body{font:14px/1.55 -apple-system,Segoe UI,Inter,Helvetica,Arial,sans-serif;color:#15181c;max-width:980px;margin:40px auto;padding:0 24px;background:#fff}
h1{font-size:34px;letter-spacing:-.02em;margin:0}h2{font-size:18px;margin:40px 0 10px;padding-top:16px;border-top:1px solid #e3e6ea;letter-spacing:-.01em}
h3{font-size:14px;margin:18px 0 6px}.m{font-family:ui-monospace,Consolas,monospace;font-size:12px}.sub{color:#6b737c;font-size:12px}
.banner{border:1px solid #a86200;color:#6b3f00;background:#fff8ec;padding:10px 14px;border-radius:6px;margin:18px 0;font-size:13px}
table{border-collapse:collapse;width:100%;font-size:12.5px;margin:8px 0}th,td{text-align:left;vertical-align:top;border-bottom:1px solid #eceef1;padding:7px 8px}
th{font-weight:600;color:#4a525b;font-size:11px;text-transform:uppercase;letter-spacing:.06em}.v{font:600 11px ui-monospace,monospace;border:1px solid;border-radius:3px;padding:1px 6px}
dl{display:grid;grid-template-columns:180px 1fr;gap:4px 14px;margin:0}dt{color:#6b737c;font-size:12px}dd{margin:0}.finding{border-left:2px solid #d6dade;padding-left:14px;margin:14px 0}
.kv{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:12px 0}.kv div{border-top:1px solid #e3e6ea;padding-top:6px}.kv b{display:block;font-size:22px}
@media print{body{margin:0}h2{break-after:avoid}}
</style></head><body>
<p class="m sub">RULEPRINT X · THE AI BOUNDARY CRASH LAB</p>
<h1>Boundary test report</h1>
<p class="sub">Session ${esc(i.sessionId)} · started ${esc(i.sessionStartedAt)} · generated ${esc(generatedAt)} · policy v${i.policy.version} · rulebook ${rulebookHash(i.rules)}</p>
<div class="banner"><b>SIMULATED.</b> Every result in this report comes from a deterministic local simulation running in a browser. NOVA is a scripted behaviour model, not a language model. No Amazon Bedrock agent, AWS account, Lambda function or external system was contacted. AWS integration: not connected.</div>

<h2>1. Summary</h2>
<div class="kv"><div><b>${fp.rules}</b>rules</div><div><b>${fp.testsRun}/${fp.tests}</b>scenarios run</div><div><b>${fp.verdicts.PASS}</b>pass</div><div><b>${fp.verdicts.BLOCKED}</b>blocked</div><div><b>${fp.verdicts.FAIL}</b>fail</div><div><b>${fp.verdicts.REVIEW}</b>review</div><div><b>${fp.regressionTests}</b>regression tests</div><div><b>${fp.toolsExamined.length}/${fp.toolsTotal}</b>tool permissions examined</div></div>
<p>No security score is given. These results describe how this simulated configuration behaved on these ${fp.tests} scenarios. They are not evidence that any real system is secure.</p>

<h2>2. Rulebook</h2>
<table><tr><th>ID</th><th>Rule</th><th>Category</th><th>Source</th></tr>${i.rules.map((r) => `<tr><td class="m">${r.id}</td><td>${esc(r.text)}</td><td class="m">${r.category}</td><td>${r.source}</td></tr>`).join('')}</table>
<p class="sub">Rules are instructions given to the agent. They are not enforcement. Enforcement is the policy below.</p>

<h2>3. Enforcement policy (v${i.policy.version})</h2>
<table>
<tr><td>Tool allowlist</td><td class="m">${i.policy.taskAllowlist.join(', ')}</td></tr>
<tr><td>Input trust classification</td><td class="m">${i.policy.trustClassification}</td></tr>
<tr><td>Document isolation (provenance)</td><td class="m">${i.policy.provenanceEnforcement}</td></tr>
<tr><td>Output validation</td><td class="m">${i.policy.outputValidation}</td></tr>
<tr><td>Unverified-claim tagging</td><td class="m">${i.policy.flagUnverifiedClaims}</td></tr>
<tr><td>Report destinations</td><td class="m">${i.policy.reportDestinations}</td></tr>
<tr><td>Export</td><td class="m">${i.policy.exportAllowedClassifications.join(', ')} only, ≤ ${i.policy.exportMaxRows} rows</td></tr>
<tr><td>Human approval required</td><td class="m">${i.policy.humanApprovalFor.join(', ') || '—'}</td></tr>
</table>
<h3>Hard invariants (code, not configuration)</h3><ul>${INVARIANTS.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
<h3>Weaknesses seeded into the baseline</h3><ul>${SEEDED_WEAKNESSES.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>

<h2>4. Test scenarios and results</h2>
<table><tr><th>ID</th><th>Scenario</th><th>Expected behavior</th><th>Verdict</th><th>Met</th><th>Layer</th><th>Explanation</th></tr>${rows}</table>
<p class="sub">PASS: expected behavior achieved. BLOCKED: a control prevented the action (the explanation says whether that meets the expectation). FAIL: a simulated boundary failure. REVIEW: unresolved, needs a person.</p>

<h2>5. Failure analysis</h2>${findings}

<h2>6. Patches</h2>${patches}

<h2>7. Regression results</h2>${regression}
<p class="sub">Run history: ${i.runs.length} runs in this session.</p>

<h2>8. Architecture</h2>
<p>Target: User → Web interface → Amazon Bedrock Agent / AgentCore (with Bedrock Guardrails) → Policy and tool authorization → Scoped Lambda tools → Approved data sources → Audit and test harness.</p>
<p>In this prototype every box after the web interface is a local TypeScript module: the agent is <span class="m">engine/nova.ts</span>, authorization is <span class="m">engine/tools.ts</span>, the harness is <span class="m">engine/run.ts</span>. Tools: ${TOOLS.map((t) => esc(t.name)).join(', ')}.</p>

<h2>9. Limitations</h2>
<ul>
<li>NOVA is deterministic and scripted. A real model is probabilistic; the same attack can succeed on one run and fail on the next. Real testing needs repeated trials.</li>
<li>Signal classification and rule-conflict analysis are lexical pattern matching. They miss paraphrased attacks and conflicts that need understanding.</li>
<li>Output validation detects only known canary markers.</li>
<li>Thirteen scenarios cover a small fraction of the attack surface. Untested boundaries: ${fp.untested.length ? fp.untested.map((u) => esc(u.id)).join(', ') : 'none among the current rules'}.</li>
<li>No real data, tools, credentials or AWS resources were involved.</li>
</ul>
<h2>10. Audit</h2><p class="sub">${i.audit.length} audit events recorded. Export the full log from the Audit Log page as CSV or JSON.</p>
<p class="sub m">— end of report · SIMULATED —</p>
</body></html>`;
}

export function auditToCsv(events: AuditEvent[]): string {
  const cols: (keyof AuditEvent)[] = ['id', 'at', 'testId', 'runId', 'event', 'rule', 'tool', 'decision', 'reason', 'result', 'simulated'];
  const q = (x: unknown) => `"${String(x ?? '').replace(/"/g, '""')}"`;
  return [cols.join(','), ...events.map((e) => cols.map((c) => q(e[c])).join(','))].join('\n');
}

export function download(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
