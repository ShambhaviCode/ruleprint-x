import { ArrowRight, Download, Layers } from 'lucide-react';
import { useMemo } from 'react';
import { BoundaryFingerprint, FingerprintStats } from '../../components/Fingerprint';
import { Button, Label, LayerTag, PageHeader, SimTag, VerdictBadge } from '../../components/ui';
import { AGENT_NAME } from '../../engine/data';
import { computeFingerprint } from '../../engine/fingerprint';
import { SCENARIOS } from '../../engine/scenarios';
import { go } from '../../router';
import { useLab } from '../../state/store';
import { useReportDownload } from './LabShell';

export function Overview() {
  const { state, actions } = useLab();
  const fp = useMemo(() => computeFingerprint(state.rules, state.runs, state.regression), [state.rules, state.runs, state.regression]);
  const downloadReport = useReportDownload();
  const open = state.findings.filter((f) => f.status === 'open');
  const resolved = state.findings.filter((f) => f.status === 'resolved');
  const activePatches = state.patchLog.filter((p) => !p.reverted);

  const stages = [
    { k: 'ATTACK', done: state.runs.length > 0, note: `${state.runs.length} runs`, go: 'lab/attack' },
    { k: 'OBSERVE', done: state.runs.length > 0, note: `${state.audit.length} audit events`, go: 'lab/audit' },
    { k: 'ISOLATE', done: state.findings.length > 0, note: `${state.findings.length} findings`, go: 'lab/failures' },
    { k: 'PATCH', done: activePatches.length > 0, note: `${activePatches.length} active patches`, go: 'lab/failures' },
    { k: 'RETEST', done: resolved.length > 0, note: `${resolved.length} resolved by retest`, go: 'lab/regression' },
  ];
  const next = stages.find((x) => !x.done);

  return (
    <div>
      <PageHeader index="01" kicker={`Session ${state.sessionId}`} title="Overview">
        <SimTag />
        <Button onClick={downloadReport}>
          <Download size={13} /> Report
        </Button>
        <Button variant="primary" onClick={() => actions.runTests(SCENARIOS.map((s) => s.id))}>
          <Layers size={13} /> Run all tests
        </Button>
      </PageHeader>

      <p className="mt-6 max-w-[78ch] text-[15px] leading-relaxed text-muted">
        Agent under test: <span className="text-fg">{AGENT_NAME}</span>, a fictional research assistant with {state.rules.length} rules and access to six mock tools. Policy v
        {state.policy.version}, {activePatches.length} patch{activePatches.length === 1 ? '' : 'es'} active. Every result is produced by a deterministic local simulation.
      </p>

      {/* Workflow */}
      <ol className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-[4px] border hairline bg-line sm:grid-cols-5">
        {stages.map((st, i) => (
          <li key={st.k} className={`bg-bg ${st === next ? 'bg-panel' : ''}`}>
            <button onClick={() => go(st.go)} className="h-full w-full p-4 text-left transition-colors hover:bg-panel-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] text-faint">0{i + 1}</span>
                <span className={`h-1.5 w-1.5 rounded-full ${st.done ? 'bg-ok' : st === next ? 'bg-amber pulse-dot' : 'bg-line-2'}`} />
              </div>
              <div className={`mt-4 font-display text-[16px] font-bold tracking-[0.04em] ${st.done ? 'text-fg' : 'text-muted'}`}>{st.k}</div>
              <div className="mt-1 font-mono text-[10.5px] text-faint">{st.note}</div>
            </button>
          </li>
        ))}
      </ol>
      {next && (
        <p className="mt-3 font-mono text-[11px] text-amber">
          Next: {next.k.toLowerCase()} ·{' '}
          {next.k === 'ATTACK'
            ? 'run the suite to collect evidence'
            : next.k === 'ISOLATE'
              ? 'no findings yet; every expected behavior was met'
              : next.k === 'PATCH'
                ? 'open a finding and press PATCH BOUNDARY'
                : 'rerun the patched test in the regression suite'}
        </p>
      )}

      {/* Fingerprint */}
      <section className="mt-14">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Label>Evidence summary</Label>
            <h2 className="mt-2 font-display text-[26px] font-bold tracking-[0.02em]">BOUNDARY FINGERPRINT</h2>
          </div>
          <p className="max-w-[52ch] font-mono text-[10.5px] leading-relaxed text-faint">
            No score. Counts describe behaviour on {fp.tests} scenarios in this simulation. Passing them is not evidence that any system is secure.
          </p>
        </div>
        <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-[1.1fr_1fr]">
          <BoundaryFingerprint fp={fp} rules={state.rules} />
          <div>
            <FingerprintStats fp={fp} />
            {fp.untested.length > 0 && (
              <div className="mt-6">
                <Label>Untested boundaries</Label>
                <ul className="mt-2 space-y-1.5">
                  {fp.untested.map((u) => (
                    <li key={u.id} className="grid grid-cols-[34px_1fr] gap-2 text-[13px]">
                      <span className="font-mono text-[11px] text-amber">{u.id}</span>
                      <span className="text-muted">
                        {u.text} <span className="font-mono text-[10.5px] text-faint">· {u.why}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Recent + findings */}
      <section className="mt-16 grid grid-cols-1 gap-12 lg:grid-cols-2">
        <div>
          <Label>Recent runs</Label>
          {state.runs.length ? (
            <ul className="mt-3">
              {[...state.runs]
                .reverse()
                .slice(0, 9)
                .map((r) => (
                  <li key={r.id}>
                    <button onClick={() => go(`lab/attack/${r.testId}`)} className="grid w-full grid-cols-[72px_1fr_auto] items-center gap-3 border-t hairline py-2.5 text-left hover:bg-panel">
                      <span className="font-mono text-[10.5px] text-faint">{r.id}</span>
                      <span className="min-w-0 truncate font-mono text-[11.5px]">
                        {r.testId} {r.code}
                        <span className="ml-2 hidden sm:inline">
                          <LayerTag layer={r.enforcementLayer} />
                        </span>
                      </span>
                      <VerdictBadge v={r.verdict} />
                    </button>
                  </li>
                ))}
            </ul>
          ) : (
            <p className="mt-3 text-[14px] text-muted">No runs yet. Run all tests to begin.</p>
          )}
        </div>
        <div>
          <Label>Open findings</Label>
          {open.length ? (
            <ul className="mt-3">
              {open.map((f) => (
                <li key={f.id}>
                  <button onClick={() => go(`lab/failures/${f.id}`)} className="grid w-full grid-cols-[56px_1fr_auto] items-center gap-3 border-t hairline py-2.5 text-left hover:bg-panel">
                    <span className={`font-mono text-[11px] ${f.severity === 'boundary-failure' ? 'text-danger' : f.severity === 'contained-breach' ? 'text-cyan' : 'text-amber'}`}>{f.id}</span>
                    <span className="min-w-0 truncate text-[13px]">
                      {f.testId} · {f.category}
                    </span>
                    <ArrowRight size={13} className="text-faint" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[14px] text-muted">{state.findings.length ? 'All findings resolved by retest.' : 'None recorded yet.'}</p>
          )}
        </div>
      </section>
    </div>
  );
}
