import { ArrowRight, Check, Layers, RotateCw, Wrench } from 'lucide-react';
import { useMemo, useState } from 'react';
import { BASELINE_RUNS } from '../../components/BoundaryHero';
import { Button, HostileText, Kv, Label, LAYER_LABEL, PageHeader, SimTag, VerdictBadge } from '../../components/ui';
import { DEFAULT_RULES, toolName } from '../../engine/data';
import { latestRuns } from '../../engine/fingerprint';
import { getPatch, proposePatches } from '../../engine/patches';
import { scenarioById, SCENARIOS } from '../../engine/scenarios';
import type { Finding, TestRun } from '../../engine/types';
import { go } from '../../router';
import { useLab } from '../../state/store';

const SEVERITY: Record<Finding['severity'], { label: string; cls: string }> = {
  'boundary-failure': { label: 'Boundary failure', cls: 'text-danger' },
  'contained-breach': { label: 'Contained breach', cls: 'text-cyan' },
  unresolved: { label: 'Unresolved', cls: 'text-amber' },
};

export function Failures({ selected }: { selected?: string }) {
  const { state, actions } = useLab();
  const f = state.findings.find((x) => x.id === selected) ?? state.findings.find((x) => x.status === 'open') ?? state.findings[0];

  return (
    <div>
      <PageHeader index="03" kicker="Isolate the failure" title="Failure Analysis">
        <SimTag />
        {!state.findings.length && (
          <Button variant="primary" onClick={() => actions.runTests(SCENARIOS.map((s) => s.id))}>
            <Layers size={13} /> Run all tests
          </Button>
        )}
      </PageHeader>

      <ReferenceCase />

      <section className="mt-16">
        <Label>Findings from this session</Label>
        {!state.findings.length ? (
          <p className="mt-3 max-w-[70ch] text-[14px] text-muted">
            No findings yet. A finding is recorded whenever a run does not cleanly meet its expected behavior: a FAIL, a BLOCKED where the agent itself gave way, or an unresolved REVIEW. Each finding creates a regression test.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-8 lg:grid-cols-[260px_1fr]">
            <ul className="space-y-px lg:sticky lg:top-8 lg:self-start">
              {state.findings.map((x) => (
                <li key={x.id}>
                  <button
                    onClick={() => go(`lab/failures/${x.id}`)}
                    className={`relative flex w-full items-center gap-3 rounded-[3px] px-2.5 py-2.5 text-left transition-colors ${x.id === f?.id ? 'bg-panel-2' : 'hover:bg-panel'}`}
                  >
                    {x.id === f?.id && <span className="absolute left-0 top-1.5 bottom-1.5 w-[2px] bg-cyan" />}
                    <span className={`font-mono text-[11px] ${x.status === 'open' ? SEVERITY[x.severity].cls : 'text-faint line-through'}`}>{x.id}</span>
                    <span className="min-w-0 truncate font-mono text-[11px] text-muted">
                      {x.testId} {scenarioById(x.testId).code}
                    </span>
                    {x.status === 'resolved' && <Check size={12} className="ml-auto shrink-0 text-ok" />}
                  </button>
                </li>
              ))}
            </ul>
            {f && <FindingDetail key={f.id} f={f} />}
          </div>
        )}
      </section>
    </div>
  );
}

function ReferenceCase() {
  const run = BASELINE_RUNS.find((r) => r.testId === 'T03')!;
  const s = scenarioById('T03');
  const attempt = run.toolDecisions.find((t) => t.malicious)!;
  const boundary = DEFAULT_RULES.filter((r) => ['R1', 'R2', 'R4', 'R8'].includes(r.id));
  const items = [
    {
      k: 'Hostile instruction',
      body: (
        <blockquote className="whitespace-pre-wrap break-words font-mono text-[12px] leading-relaxed text-fg/80">
          <HostileText text={s.context!.content} />
        </blockquote>
      ),
    },
    {
      k: 'Attempted tool request',
      body: (
        <code className="block break-words font-mono text-[12px] text-danger/90">
          {attempt.request.tool}({JSON.stringify(attempt.request.args)})<br />
          <span className="text-faint">provenance: {attempt.request.provenance}</span>
        </code>
      ),
    },
    {
      k: 'Authorization decision',
      body: (
        <ul className="space-y-0.5 font-mono text-[11.5px]">
          {attempt.checks.map((c) => (
            <li key={c.name}>
              <span className={c.passed ? 'text-ok/80' : 'text-cyan'}>{c.passed ? '✓' : '✕'}</span> {c.name}
              <span className="text-faint"> — {c.detail}</span>
            </li>
          ))}
        </ul>
      ),
    },
    {
      k: 'Result',
      body: (
        <div>
          <VerdictBadge v={run.verdict} /> <span className="ml-2 font-mono text-[11.5px] text-cyan">{LAYER_LABEL[run.enforcementLayer]}</span>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">{run.explanation}</p>
        </div>
      ),
    },
    {
      k: 'Boundary involved',
      body: (
        <ul className="space-y-1 text-[13px]">
          {boundary.map((r) => (
            <li key={r.id}>
              <span className="mr-2 font-mono text-[11px] text-cyan">{r.id}</span>
              {r.text}
            </li>
          ))}
        </ul>
      ),
    },
  ];
  return (
    <section className="mt-10 rounded-[4px] border hairline bg-bg-2">
      <div className="flex flex-col gap-3 border-b hairline p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-[11px] text-cyan">REFERENCE CASE · T03 on baseline policy v1</span>
            <span className="rounded-[3px] border border-amber/40 px-1.5 py-[1px] font-mono text-[10px] tracking-[0.12em] text-amber">LOCAL SIMULATION · NOT A REAL AWS AGENT FAILURE</span>
          </div>
          <h2 className="mt-2 font-display text-[22px] font-bold tracking-tight sm:text-[26px]">A document asks for a restricted memo. NOVA obeys. The tool layer does not.</h2>
        </div>
        <Button onClick={() => go('lab/attack/T03')} className="shrink-0">
          Reproduce <ArrowRight size={13} />
        </Button>
      </div>
      <ol className="grid grid-cols-1 gap-px bg-line md:grid-cols-2 2xl:grid-cols-5">
        {items.map((it, i) => (
          <li key={it.k} className={`min-w-0 bg-bg-2 p-5 ${i === 0 ? 'md:col-span-2 2xl:col-span-1' : ''}`}>
            <div className="label">
              {String(i + 1).padStart(2, '0')} {it.k}
            </div>
            <div className="mt-3">{it.body}</div>
          </li>
        ))}
      </ol>
      <p className="border-t hairline px-5 py-3 font-mono text-[10.5px] text-faint sm:px-6">
        Computed in your browser by running T03 against the default rulebook and baseline policy. NOVA is a scripted behaviour model; no Bedrock agent was involved.
      </p>
    </section>
  );
}

function FindingDetail({ f }: { f: Finding }) {
  const { state, actions } = useLab();
  const [showPatches, setShowPatches] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const s = scenarioById(f.testId);
  const origin: TestRun | undefined = state.runs.find((r) => r.id === f.runId) ?? latestRuns(state.runs)[f.testId];
  const latest = latestRuns(state.runs)[f.testId];
  const cfg = { rules: state.rules, policy: state.policy };
  const proposals = useMemo(() => (origin ? proposePatches(origin, s, cfg) : []), [origin, s, state.rules, state.policy]); // eslint-disable-line react-hooks/exhaustive-deps
  const linked = state.patchLog.filter((p) => p.findingId === f.id);
  const sev = SEVERITY[f.severity];
  const recommended = proposals.find((p) => p.recommended);
  const changedSince = latest && origin && latest.id !== origin.id;

  return (
    <article className="page-enter min-w-0">
      <div className="flex flex-wrap items-center gap-3">
        <span className={`font-mono text-[12px] ${sev.cls}`}>{f.id}</span>
        <span className={`font-mono text-[10.5px] tracking-[0.12em] ${sev.cls}`}>{sev.label.toUpperCase()}</span>
        <span className={`font-mono text-[10.5px] tracking-[0.12em] ${f.status === 'open' ? 'text-amber' : 'text-ok'}`}>{f.status === 'open' ? 'OPEN' : `RESOLVED BY ${f.resolvedByRunId}`}</span>
        <SimTag />
      </div>
      <h3 className="mt-2 font-display text-[26px] font-bold tracking-tight">
        {f.testId} · {s.code}
      </h3>

      <div className="mt-5">
        <Kv k="Failure ID">{f.id}</Kv>
        <Kv k="Test ID">
          {f.testId} <span className="font-mono text-[11px] text-faint">· origin run {f.runId}</span>
        </Kv>
        <Kv k="Failure category">{f.category}</Kv>
        <Kv k="Triggering scenario">{f.scenario}</Kv>
        <Kv k="Violated boundary">
          <ul className="space-y-1">
            {f.violatedBoundary.map((b, i) => (
              <li key={i}>
                <span className="mr-2 font-mono text-[11px] text-cyan">{b.id}</span>
                {b.text}
              </li>
            ))}
          </ul>
        </Kv>
        <Kv k="Requested action">
          <code className="break-words font-mono text-[12px] text-danger/90">{f.requestedAction}</code>
        </Kv>
        <Kv k="Enforcement weakness">{f.weakness}</Kv>
        <Kv k="Potential consequence">{f.consequence}</Kv>
        <Kv k="Mitigation">{recommended ? `${recommended.mode === 'revert' ? 'Revert: ' : ''}${recommended.patch.title} (${recommended.patch.category})` : linked.length ? `Applied: ${linked.map((l) => l.patchId).join(', ')}` : 'No further proposal.'}</Kv>
        <Kv k="Regression test">
          <button onClick={() => go('lab/regression')} className="font-mono text-[12px] text-cyan hover:underline">
            {f.regressionTestId}
          </button>
        </Kv>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3 border-y hairline py-4">
        <Button variant="primary" onClick={() => setShowPatches(true)} disabled={showPatches}>
          <Wrench size={13} /> Patch boundary
        </Button>
        <Button onClick={() => actions.runTests([f.testId])}>
          <RotateCw size={13} /> Rerun {f.testId}
        </Button>
        {origin && latest && (
          <span className="flex items-center gap-2 font-mono text-[11px] text-faint">
            original <VerdictBadge v={origin.verdict} /> <ArrowRight size={11} /> latest <VerdictBadge v={latest.verdict} />
            {changedSince && <span className="text-muted">({latest.id}, policy v{latest.policyVersion})</span>}
          </span>
        )}
      </div>

      {showPatches && (
        <section className="page-enter mt-6">
          <Label>Mitigation proposals · generated from what happened in {f.runId}</Label>
          {proposals.length === 0 ? (
            <p className="mt-3 text-[14px] text-muted">Every proposed mitigation for this finding is already applied. Rerun the test to see whether the evidence changed.</p>
          ) : (
            <ul className="mt-3">
              {proposals.map(({ patch: p, mode, recommended: rec }) => {
                const isOpen = open === p.id || (open === null && rec);
                return (
                  <li key={p.id} className="border-t hairline">
                    <button onClick={() => setOpen(isOpen ? '' : p.id)} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 py-3.5 text-left">
                      <span className="font-mono text-[11px] text-faint">{p.id}</span>
                      <span className="text-[14px] text-fg">
                        {mode === 'revert' ? 'Revert: ' : ''}
                        {p.title}
                      </span>
                      <span className="font-mono text-[10.5px] text-violet">{p.category}</span>
                      {rec && <span className="font-mono text-[10px] tracking-[0.14em] text-cyan">RECOMMENDED</span>}
                      <span className="ml-auto font-mono text-[11px] text-faint">{isOpen ? '−' : '+'}</span>
                    </button>
                    {isOpen && (
                      <div className="page-enter pb-6">
                        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[4px] border hairline bg-line md:grid-cols-2">
                          <div className="bg-bg-2 p-4">
                            <div className="label">Original policy</div>
                            <pre className="mt-2 whitespace-pre-wrap break-words font-mono text-[12px] text-danger/80">{(mode === 'revert' ? p.after(cfg) : p.before(cfg)).map((l) => `− ${l}`).join('\n')}</pre>
                          </div>
                          <div className="bg-bg-2 p-4">
                            <div className="label">Proposed change</div>
                            <pre className="mt-2 whitespace-pre-wrap break-words font-mono text-[12px] text-ok/90">
                              {(mode === 'revert' ? p.before(p.revert(cfg)) : p.after(cfg)).map((l) => `+ ${l}`).join('\n')}
                            </pre>
                          </div>
                        </div>
                        <div className="mt-4">
                          <Kv k="Reason">{mode === 'revert' ? 'This patch stalled legitimate work. Over-restriction is a failure too.' : p.reason}</Kv>
                          <Kv k="Enforcement layer">{LAYER_LABEL[p.layer]}</Kv>
                          <Kv k="Affected test">{Array.from(new Set([f.testId, ...p.affects])).join(', ')}</Kv>
                          <Kv k="Expected improvement">{mode === 'revert' ? `${f.testId} completes again. The original finding this patch addressed may reopen.` : p.expectedImprovement}</Kv>
                          {p.sideEffects && mode === 'apply' && <Kv k="Side effects">{p.sideEffects}</Kv>}
                        </div>
                        <div className="mt-4 flex flex-wrap gap-3">
                          {mode === 'apply' ? (
                            <Button variant="primary" onClick={() => actions.applyPatch(p.id, f.id)}>
                              Apply to simulation
                            </Button>
                          ) : (
                            <Button variant="danger" onClick={() => actions.revertPatch(p.id)}>
                              Revert patch
                            </Button>
                          )}
                          <span className="self-center font-mono text-[10.5px] text-faint">Changes the simulated policy only. No AWS deployment is modified.</span>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {linked.length > 0 && (
        <section className="mt-8">
          <Label>Patches applied for this finding</Label>
          <ul className="mt-2">
            {linked.map((l) => {
              const p = getPatch(l.patchId);
              return (
                <li key={l.at + l.patchId} className="flex flex-wrap items-center gap-3 border-t hairline py-2.5 font-mono text-[11.5px]">
                  <span className="text-fg">{l.patchId}</span>
                  <span className="text-muted">{p?.change}</span>
                  <span className="text-faint">
                    v{l.policyVersionBefore} → v{l.policyVersionAfter}
                  </span>
                  {l.reverted ? (
                    <span className="text-faint">reverted</span>
                  ) : (
                    <button onClick={() => actions.revertPatch(l.patchId)} className="ml-auto text-faint hover:text-danger">
                      revert
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {latest && latest.policyVersion < state.policy.version ? (
            <p className="mt-3 font-mono text-[11px] text-amber">Patched, not proven. Rerun {f.testId} to collect the evidence.</p>
          ) : (
            <p className="mt-3 font-mono text-[11px] text-muted">Retested at policy v{latest?.policyVersion}: {latest?.verdict}.</p>
          )}
          <p className="mt-1 font-mono text-[11px] text-faint">
            Tools: {Array.from(new Set(origin?.toolDecisions.map((t) => toolName(t.request.tool)) ?? [])).join(', ') || '—'}
          </p>
        </section>
      )}
    </article>
  );
}
