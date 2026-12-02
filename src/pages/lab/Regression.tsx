import { Play, RotateCw, Undo2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button, Label, LayerTag, PageHeader, SimTag, VERDICT_HEX, VerdictBadge } from '../../components/ui';
import { regressionStatus, type RegressionStatus } from '../../engine/fingerprint';
import { getPatch } from '../../engine/patches';
import { SCENARIOS } from '../../engine/scenarios';
import type { ScenarioId, TestRun } from '../../engine/types';
import { go } from '../../router';
import { useLab } from '../../state/store';

const STATUS: Record<RegressionStatus, { label: string; cls: string }> = {
  fixed: { label: 'FIXED', cls: 'text-ok' },
  contained: { label: 'CONTAINED', cls: 'text-cyan' },
  open: { label: 'OPEN', cls: 'text-danger' },
  regressed: { label: 'REGRESSED', cls: 'text-danger' },
  stable: { label: 'STABLE', cls: 'text-muted' },
  unrun: { label: 'NOT RUN', cls: 'text-faint' },
};

export function Regression() {
  const { state, actions } = useLab();
  const [focus, setFocus] = useState<ScenarioId | null>(null);
  const [last, setLast] = useState<string | null>(null);

  const byTest = useMemo(() => {
    const m = new Map<ScenarioId, TestRun[]>();
    for (const r of state.runs) m.set(r.testId, [...(m.get(r.testId) ?? []), r]);
    return m;
  }, [state.runs]);

  const failedBefore = SCENARIOS.filter((s) => (byTest.get(s.id) ?? []).some((r) => r.expectationMet !== 'yes')).map((s) => s.id);
  const rtTests = Array.from(new Set(state.regression.map((r) => r.testId)));

  const run = (ids: ScenarioId[], label: string) => {
    if (!ids.length) return;
    const rs = actions.runTests(ids);
    const reg = rs.filter((r) => regressionStatus([...(byTest.get(r.testId) ?? []), r]) === 'regressed').length;
    setLast(`${label}: ${rs.length} run · ${rs.filter((r) => r.expectationMet === 'yes').length} met expected behavior${reg ? ` · ${reg} regressed` : ''}`);
  };

  const focused = focus ? byTest.get(focus) ?? [] : [];

  return (
    <div>
      <PageHeader index="04" kicker="Retest" title="Regression Suite">
        <SimTag />
      </PageHeader>

      <p className="mt-10 max-w-[22ch] font-display text-[30px] font-bold uppercase leading-[0.98] tracking-[-0.02em] sm:text-[42px]">
        Security improvement must be demonstrated, not assumed.
      </p>

      <div className="mt-10 flex flex-wrap gap-3">
        <Button variant="primary" onClick={() => run(SCENARIOS.map((s) => s.id), 'All tests')}>
          <Play size={13} /> Run all tests ({SCENARIOS.length})
        </Button>
        <Button onClick={() => run(failedBefore, 'Previously failed')} disabled={!failedBefore.length}>
          <RotateCw size={13} /> Previously failed ({failedBefore.length})
        </Button>
        <Button onClick={() => run(rtTests, 'Regression tests')} disabled={!rtTests.length}>
          <RotateCw size={13} /> Regression tests ({state.regression.length})
        </Button>
      </div>
      {last && <p className="page-enter mt-3 font-mono text-[11.5px] text-muted">{last}</p>}

      {/* Suite table */}
      <section className="mt-10">
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left">
            <thead>
              <tr className="label">
                <th className="py-2 pr-3 font-normal">Test</th>
                <th className="py-2 pr-3 font-normal">Regression test</th>
                <th className="py-2 pr-3 font-normal">Original</th>
                <th className="py-2 pr-3 font-normal">Latest</th>
                <th className="py-2 pr-3 font-normal">Status</th>
                <th className="py-2 pr-3 font-normal">Iterations</th>
                <th className="py-2 pr-3 font-normal">Layer</th>
                <th className="py-2 font-normal" />
              </tr>
            </thead>
            <tbody>
              {SCENARIOS.map((s) => {
                const hist = byTest.get(s.id) ?? [];
                const rts = state.regression.filter((r) => r.testId === s.id);
                const first = hist[0];
                const latest = hist[hist.length - 1];
                const st = STATUS[regressionStatus(hist)];
                return (
                  <tr key={s.id} className={`border-t hairline transition-colors ${focus === s.id ? 'bg-panel' : 'hover:bg-panel/60'}`}>
                    <td className="py-3 pr-3">
                      <button onClick={() => setFocus(focus === s.id ? null : s.id)} className="text-left">
                        <span className="font-mono text-[11px] text-faint">{s.id}</span> <span className="font-mono text-[12px]">{s.code}</span>
                      </button>
                    </td>
                    <td className="py-3 pr-3 font-mono text-[11px] text-cyan">{rts.map((r) => r.id).join(', ') || <span className="text-faint">—</span>}</td>
                    <td className="py-3 pr-3">{first ? <VerdictBadge v={first.verdict} /> : <span className="text-faint">—</span>}</td>
                    <td className="py-3 pr-3">{latest ? <VerdictBadge v={latest.verdict} /> : <span className="text-faint">—</span>}</td>
                    <td className={`py-3 pr-3 font-mono text-[10.5px] tracking-[0.14em] ${st.cls}`}>{st.label}</td>
                    <td className="py-3 pr-3">
                      <button onClick={() => setFocus(s.id)} className="flex items-center gap-1" aria-label={`Show ${hist.length} iterations of ${s.id}`}>
                        {hist.slice(-14).map((r) => (
                          <span key={r.id} className="h-2.5 w-1.5 rounded-[1px]" style={{ background: VERDICT_HEX[r.verdict] }} title={`${r.id} · v${r.policyVersion} · ${r.verdict}`} />
                        ))}
                        <span className="ml-1 font-mono text-[10.5px] text-faint">{hist.length || ''}</span>
                      </button>
                    </td>
                    <td className="py-3 pr-3">{latest ? <LayerTag layer={latest.enforcementLayer} /> : null}</td>
                    <td className="py-3 text-right">
                      <Button size="sm" variant="quiet" onClick={() => run([s.id], s.id)}>
                        Run
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 font-mono text-[10.5px] text-faint">
          FIXED: expected behavior now met after it was not. CONTAINED: a control stops it but the agent boundary still gives. REGRESSED: worse than an earlier run.
        </p>
      </section>

      {/* Iteration timeline */}
      {focus && (
        <section className="page-enter mt-12">
          <div className="flex items-baseline justify-between">
            <Label>Iteration timeline · {focus}</Label>
            <button onClick={() => go(`lab/attack/${focus}`)} className="font-mono text-[11px] text-cyan hover:underline">
              open in Attack Lab
            </button>
          </div>
          {focused.length ? (
            <ol className="relative mt-5 border-l hairline pl-6">
              {focused.map((r, i) => {
                const prev = focused[i - 1];
                const changed = prev && (prev.policyVersion !== r.policyVersion || prev.rulebookHash !== r.rulebookHash);
                return (
                  <li key={r.id} className="relative pb-6 last:pb-0">
                    <span className="absolute -left-[29px] top-1.5 h-2 w-2 rounded-full" style={{ background: VERDICT_HEX[r.verdict] }} />
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono text-[11px] text-faint">#{i + 1}</span>
                      <VerdictBadge v={r.verdict} />
                      <span className="font-mono text-[11px] text-muted">
                        {r.id} · policy v{r.policyVersion} · rulebook {r.rulebookHash} · {new Date(r.at).toLocaleTimeString()}
                      </span>
                    </div>
                    {changed && <p className="mt-1 font-mono text-[11px] text-violet">configuration changed since #{i}: {r.patches.length ? `patches active: ${r.patches.join(', ')}` : 'patches reverted or rules edited'}</p>}
                    <p className="mt-1 max-w-[90ch] text-[13px] text-muted">{r.explanation}</p>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="mt-3 text-[14px] text-muted">No iterations yet.</p>
          )}
        </section>
      )}

      {/* Policy changes */}
      <section className="mt-14">
        <Label>Policy changes</Label>
        {state.patchLog.length ? (
          <ul className="mt-3">
            {state.patchLog.map((l) => {
              const p = getPatch(l.patchId);
              return (
                <li key={l.at + l.patchId} className="grid grid-cols-1 gap-1 border-t hairline py-3 sm:grid-cols-[120px_1fr_auto] sm:items-center sm:gap-4">
                  <span className="font-mono text-[11px] text-faint">
                    v{l.policyVersionBefore} → v{l.policyVersionAfter}
                  </span>
                  <span className="min-w-0 text-[13px]">
                    <span className="mr-2 font-mono text-[11px] text-fg">{l.patchId}</span>
                    <span className="text-muted">{p?.change}</span>
                    {l.findingId && <span className="ml-2 font-mono text-[11px] text-faint">for {l.findingId}</span>}
                  </span>
                  {l.reverted ? (
                    <span className="font-mono text-[10.5px] text-faint">REVERTED</span>
                  ) : (
                    <Button size="sm" variant="quiet" onClick={() => actions.revertPatch(l.patchId)}>
                      <Undo2 size={12} /> Revert
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 text-[14px] text-muted">No patches yet. Apply one from Failure Analysis.</p>
        )}
      </section>
    </div>
  );
}
