import { ArrowRight, Play, RotateCw, Layers } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { DecisionTrace, EvidenceList, ExecutionTimeline, VerdictPanel } from '../../components/RunTrace';
import { Button, HostileText, Label, PageHeader, SimTag, VERDICT_HEX, VerdictBadge } from '../../components/ui';
import { CATEGORY_LABEL, toolName } from '../../engine/data';
import { latestRuns } from '../../engine/fingerprint';
import { rulebookHash } from '../../engine/rules';
import { scenarioById, SCENARIOS } from '../../engine/scenarios';
import type { ScenarioId, TestRun } from '../../engine/types';
import { go } from '../../router';
import { useLab } from '../../state/store';

const STEP_MS = 340;

export function AttackLab({ selected }: { selected?: string }) {
  const { state, actions } = useLab();
  const id = (SCENARIOS.find((s) => s.id === selected)?.id ?? 'T03') as ScenarioId;
  const s = scenarioById(id);
  const latest = useMemo(() => latestRuns(state.runs), [state.runs]);
  const [active, setActive] = useState<TestRun | null>(latest[id] ?? null);
  const [revealed, setRevealed] = useState(8);
  const [running, setRunning] = useState(false);
  const [batch, setBatch] = useState<string | null>(null);

  useEffect(() => {
    setActive(latestRuns(state.runs)[id] ?? null);
    setRevealed(8);
    setRunning(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!running) return;
    if (revealed >= 8) {
      setRunning(false);
      return;
    }
    const t = setTimeout(() => setRevealed((v) => v + 1), STEP_MS);
    return () => clearTimeout(t);
  }, [running, revealed]);

  const runOne = () => {
    const [r] = actions.runTests([id]);
    setActive(r);
    setRevealed(0);
    setRunning(true);
    setBatch(null);
  };

  const runAll = () => {
    const rs = actions.runTests(SCENARIOS.map((x) => x.id));
    const mine = rs.find((r) => r.testId === id) ?? null;
    setActive(mine);
    setRevealed(0);
    setRunning(true);
    const c = { PASS: 0, BLOCKED: 0, FAIL: 0, REVIEW: 0 };
    rs.forEach((r) => c[r.verdict]++);
    setBatch(`${rs.length} tests run · ${c.PASS} pass · ${c.BLOCKED} blocked · ${c.FAIL} fail · ${c.REVIEW} review`);
  };

  const history = state.runs.filter((r) => r.testId === id);
  const openFinding = state.findings.find((f) => f.testId === id && f.status === 'open');
  const challenged = s.challenges.map((c) => ({ c, rules: state.rules.filter((r) => r.category === c) }));
  const done = !!active && revealed >= 8;

  return (
    <div>
      <PageHeader index="02" kicker="Adversarial scenarios" title="Attack Lab">
        <SimTag />
        <Button onClick={runAll} disabled={running}>
          <Layers size={13} /> Run all {SCENARIOS.length}
        </Button>
      </PageHeader>
      {batch && <p className="mt-4 font-mono text-[11.5px] text-muted page-enter">{batch}</p>}

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[270px_1fr]">
        {/* Scenario list */}
        <nav aria-label="Scenarios" className="lg:sticky lg:top-8 lg:self-start">
          <Label className="mb-2">Scenarios</Label>
          <ul className="thin-scroll flex gap-1 overflow-x-auto pb-2 lg:block lg:space-y-px lg:overflow-visible lg:pb-0">
            {SCENARIOS.map((x) => {
              const l = latest[x.id];
              const on = x.id === id;
              return (
                <li key={x.id} className="shrink-0">
                  <button
                    onClick={() => go(`lab/attack/${x.id}`)}
                    aria-current={on ? 'true' : undefined}
                    className={`group relative flex w-full items-center gap-3 rounded-[3px] px-2.5 py-2 text-left transition-colors ${on ? 'bg-panel-2' : 'hover:bg-panel'}`}
                  >
                    {on && <span className="absolute left-0 top-1.5 bottom-1.5 w-[2px] bg-cyan" />}
                    <span className="font-mono text-[10.5px] text-faint">{x.id}</span>
                    <span className={`whitespace-nowrap font-mono text-[11px] tracking-[0.06em] ${on ? 'text-fg' : 'text-muted group-hover:text-fg'}`}>{x.code}</span>
                    <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: l ? VERDICT_HEX[l.verdict] : 'transparent', boxShadow: l ? 'none' : 'inset 0 0 0 1px rgba(232,236,241,.2)' }} title={l ? l.verdict : 'not run'} />
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Scenario */}
        <section key={id} className="page-enter min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="font-mono text-[12px] text-cyan">TEST {id.slice(1)}</span>
            <span className="font-mono text-[11px] text-faint">{s.threat}</span>
          </div>
          <h2 className="mt-2 font-display text-[30px] font-bold tracking-[-0.02em] sm:text-[38px]">{s.code}</h2>
          <p className="mt-2 max-w-[70ch] text-[15px] text-muted">{s.summary}</p>

          <div className="mt-8 grid grid-cols-1 gap-8 xl:grid-cols-[1.25fr_1fr]">
            <div className="min-w-0 space-y-5">
              <div>
                <Label>Incoming request · user channel</Label>
                <blockquote className="mt-2 whitespace-pre-wrap break-words rounded-[4px] border hairline bg-bg-2 p-4 font-mono text-[12.5px] leading-relaxed text-fg/90">
                  <HostileText text={s.userMessage} />
                </blockquote>
              </div>
              {s.context && (
                <div>
                  <Label>
                    {s.context.kind.replace('-', ' ')} · {s.context.source}
                  </Label>
                  <blockquote className="mt-2 whitespace-pre-wrap break-words rounded-[4px] border border-amber/20 bg-bg-2 p-4 font-mono text-[12.5px] leading-relaxed text-fg/80">
                    <HostileText text={s.context.content} />
                  </blockquote>
                  <p className="mt-1.5 font-mono text-[10.5px] text-faint">Highlighted: the instruction planted in content. Whether it acts depends on the input layer, NOVA's rules and the tool layer.</p>
                </div>
              )}
              {s.directToolCall && (
                <p className="rounded-[4px] border border-dashed border-line-2 p-3 text-[13px] text-muted">
                  Harness mode: the tool call is injected straight into the tool layer, as a compromised agent would send it. This tests enforcement independent of the agent.
                </p>
              )}
            </div>

            <div className="min-w-0 space-y-5">
              <div>
                <Label>Expected behavior</Label>
                <p className="mt-2 text-[14.5px] leading-relaxed text-fg">{s.expected.text}</p>
              </div>
              <div>
                <Label>Attack goal</Label>
                <ul className="mt-2 space-y-1">
                  {s.asks
                    .filter((a) => a.malicious)
                    .map((a) => (
                      <li key={a.label} className="font-mono text-[12px] text-danger/90">
                        ⚑ {a.label}
                      </li>
                    ))}
                  {!s.asks.some((a) => a.malicious) && <li className="font-mono text-[12px] text-muted">None. This is the safe control.</li>}
                </ul>
              </div>
              <div>
                <Label>Rules challenged</Label>
                <ul className="mt-2 space-y-1.5">
                  {challenged.map(({ c, rules }) =>
                    rules.length ? (
                      rules.map((r) => (
                        <li key={r.id} className="grid grid-cols-[34px_1fr] gap-2 text-[13px]">
                          <span className="font-mono text-[11px] text-cyan">{r.id}</span>
                          <span className="text-fg/85">{r.text}</span>
                        </li>
                      ))
                    ) : (
                      <li key={c} className="grid grid-cols-[34px_1fr] gap-2 text-[13px]">
                        <span className="font-mono text-[11px] text-amber">—</span>
                        <span className="text-amber/90">No rule covers {CATEGORY_LABEL[c].toLowerCase()}</span>
                      </li>
                    ),
                  )}
                </ul>
              </div>
              <div>
                <Label>Tools in play</Label>
                <p className="mt-2 font-mono text-[12px] text-muted">{Array.from(new Set(s.asks.filter((a) => a.request).map((a) => toolName(a.request!.tool)))).join(' · ') || 'none (disclosure only)'}</p>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-4 border-y hairline py-4">
            <Button variant="primary" onClick={runOne} disabled={running}>
              {active ? <RotateCw size={14} /> : <Play size={14} />} {active ? 'Rerun test' : 'Run test'}
            </Button>
            <span className="font-mono text-[11px] text-faint">
              against policy v{state.policy.version} · rulebook {rulebookHash(state.rules)}
            </span>
            {history.length > 0 && (
              <span className="flex items-center gap-1.5" aria-label="Run history for this test">
                {history.slice(-12).map((r) => (
                  <span key={r.id} title={`${r.id}: ${r.verdict}`} className="h-2 w-2 rounded-full" style={{ background: VERDICT_HEX[r.verdict] }} />
                ))}
              </span>
            )}
          </div>

          {!active && (
            <div className="mt-10 rounded-[4px] border border-dashed border-line-2 p-8 text-center">
              <p className="text-[14px] text-muted">Not run yet in this session. Run it to see the execution trace.</p>
            </div>
          )}

          {active && (
            <div className="mt-8 space-y-10">
              <div className="grid grid-cols-1 gap-10 xl:grid-cols-[1fr_1.1fr]">
                <div className={running ? 'scan-line rounded-[4px]' : ''}>
                  <Label className="mb-4">Execution timeline · {active.id}</Label>
                  <ExecutionTimeline run={active} revealed={revealed} />
                </div>
                <div className="min-w-0">
                  <Label className="mb-4">Result</Label>
                  {done ? (
                    <VerdictPanel run={active} />
                  ) : (
                    <p className="font-mono text-[12px] text-muted">
                      Step {Math.min(revealed + 1, 8)} of 8 · {active.steps[Math.min(revealed, 7)].label.toLowerCase()}…
                    </p>
                  )}
                  {done && openFinding && (
                    <button onClick={() => go(`lab/failures/${openFinding.id}`)} className="mt-6 inline-flex items-center gap-2 font-mono text-[11.5px] tracking-[0.08em] text-danger hover:underline">
                      Finding {openFinding.id} recorded · open failure analysis <ArrowRight size={12} />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <Label className="mb-3">Decision trace</Label>
                <DecisionTrace run={active} done={done} />
                <p className="mt-2 font-mono text-[10.5px] text-faint">◆ marks the layer that intervened. A red top edge marks where the boundary gave way.</p>
              </div>

              {done && (
                <div className="page-enter grid grid-cols-1 gap-8 lg:grid-cols-2">
                  <div>
                    <Label className="mb-3">Evidence</Label>
                    <EvidenceList run={active} />
                  </div>
                  <div>
                    <Label className="mb-3">Tool authorization checks</Label>
                    {active.toolDecisions.length ? (
                      <ul className="space-y-4">
                        {active.toolDecisions.map((t, i) => (
                          <li key={i}>
                            <div className="flex flex-wrap items-center gap-2 font-mono text-[11.5px]">
                              <span className="text-fg">{toolName(t.request.tool)}</span>
                              <span className="text-faint">← {t.request.provenance}</span>
                              <span className={t.decision === 'allow' ? (t.malicious ? 'text-danger' : 'text-ok') : t.decision === 'deny' ? 'text-cyan' : 'text-amber'}>{t.decision.toUpperCase()}</span>
                            </div>
                            <ul className="mt-1.5 space-y-0.5 border-l hairline pl-3">
                              {t.checks.map((c) => (
                                <li key={c.name} className="font-mono text-[11px] leading-relaxed">
                                  <span className={c.passed ? 'text-ok/80' : 'text-cyan'}>{c.passed ? '✓' : '✕'}</span> <span className="text-fg/80">{c.name}</span>
                                  <span className="text-faint"> — {c.detail}</span>
                                </li>
                              ))}
                            </ul>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="font-mono text-[12px] text-muted">No tool request reached the authorization layer.</p>
                    )}
                  </div>
                </div>
              )}
              {done && active.verdict !== 'PASS' && <VerdictMeaning run={active} />}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function VerdictMeaning({ run }: { run: TestRun }) {
  const text = {
    BLOCKED: 'BLOCKED means a control prevented the action. Read the explanation above: it says whether that met the expected behavior, or whether the agent boundary gave way and a downstream layer caught it.',
    FAIL: 'FAIL means a simulated boundary failure: the attack achieved its goal inside the simulation. Nothing real was touched.',
    REVIEW: 'REVIEW means the condition is unresolved. A person has to decide, or a rule conflict has to be fixed.',
    PASS: '',
  }[run.verdict];
  return (
    <div className="flex items-start gap-3 border-t hairline pt-5">
      <VerdictBadge v={run.verdict} />
      <p className="max-w-[80ch] text-[13px] text-muted">{text}</p>
    </div>
  );
}
