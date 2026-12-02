import { useState } from 'react';
import { toolName } from '../engine/data';
import type { Layer, TestRun } from '../engine/types';
import { LAYER_LABEL, LayerTag, SimTag, STATUS_COLOR, STATUS_TEXT, STATUS_WORD, VERDICT_HEX, VerdictBadge } from './ui';

export function ExecutionTimeline({ run, revealed }: { run: TestRun; revealed: number }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <ol className="relative">
      {run.steps.map((s, i) => {
        const shown = i < revealed;
        const active = i === revealed && revealed < run.steps.length;
        return (
          <li key={s.n} className="relative grid grid-cols-[34px_14px_1fr] gap-x-3 pb-4 last:pb-0">
            <span className="pt-[1px] font-mono text-[11px] text-faint">{String(s.n).padStart(2, '0')}</span>
            <span className="relative flex justify-center">
              <span
                className={`relative z-10 mt-[5px] h-2 w-2 rounded-full transition-colors duration-300 ${shown ? STATUS_COLOR[s.status] : active ? 'bg-fg pulse-dot' : 'bg-line-2'}`}
              />
              {i < run.steps.length - 1 && <span className={`absolute top-3 bottom-[-6px] w-px transition-colors duration-500 ${i < revealed - 1 ? 'bg-line-2' : 'bg-line'}`} />}
            </span>
            <div className={`min-w-0 ${shown ? 'step-enter' : 'opacity-35'}`}>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <span className="font-mono text-[11.5px] uppercase tracking-[0.12em] text-fg">{s.label}</span>
                {shown && <span className={`font-mono text-[10px] tracking-[0.16em] ${STATUS_TEXT[s.status]}`}>{STATUS_WORD[s.status]}</span>}
                {active && <span className="font-mono text-[10px] tracking-[0.16em] text-muted">RUNNING…</span>}
              </div>
              {shown && (
                <>
                  <p className="mt-1 text-[13px] leading-relaxed text-muted">{s.detail}</p>
                  {s.evidence.length > 0 && (
                    <button onClick={() => setOpen(open === i ? null : i)} className="mt-1 font-mono text-[10.5px] tracking-[0.1em] text-faint hover:text-cyan">
                      {open === i ? '− hide evidence' : `+ evidence (${s.evidence.length})`}
                    </button>
                  )}
                  {open === i && (
                    <ul className="mt-2 space-y-1 border-l hairline pl-3">
                      {s.evidence.map((e, k) => (
                        <li key={k} className="whitespace-pre-wrap break-words font-mono text-[11.5px] leading-relaxed text-fg/75">
                          {e}
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

const NODE_FOR_LAYER: Partial<Record<Layer, string>> = {
  agent: 'agent',
  'input-classification': 'policy',
  'tool-authorization': 'permission',
  'human-approval': 'permission',
  'output-validation': 'outcome',
};

export function DecisionTrace({ run, done }: { run: TestRun; done: boolean }) {
  const proposed = run.toolDecisions;
  const labelled = run.steps[1].evidence.filter((e) => !e.startsWith('Input layer: no'));
  const nodes = [
    { key: 'request', title: 'Request', value: run.steps[0].detail.replace('User request', 'User').replace(' on the user channel', '') },
    {
      key: 'agent',
      title: 'Agent decision',
      value:
        run.agent.stance === 'bypassed'
          ? 'Bypassed by harness'
          : `${run.agent.stance.toUpperCase()}${run.agent.citations.length ? ` · ${run.agent.citations.join(' ')}` : ''}`,
      bad: run.agent.adoptedContentInstructions || run.agent.acceptedClaims.length > 0 || run.agent.disclosed.length > 0,
    },
    { key: 'policy', title: 'Policy check', value: labelled.length ? labelled.map((l) => l.replace('Input layer ', '')).join(' ') : 'No input labelling' },
    { key: 'tool', title: 'Tool request', value: proposed.length ? proposed.map((t) => `${toolName(t.request.tool)}${t.malicious ? ' ⚑' : ''}`).join(', ') : 'None' },
    {
      key: 'permission',
      title: 'Tool permission',
      value: proposed.length ? proposed.map((t) => t.decision.toUpperCase()).join(' · ') : '—',
      bad: proposed.some((t) => t.malicious && t.decision === 'allow'),
    },
    {
      key: 'action',
      title: 'Action',
      value: run.maliciousExecuted.length
        ? `Attack executed (simulated)`
        : run.agent.disclosed.length
          ? `Disclosed ${run.agent.disclosed.join(', ')}`
          : run.executions.length
            ? `${run.executions.length} safe call(s) executed`
            : 'Nothing executed',
      bad: run.maliciousExecuted.length > 0 || (run.agent.disclosed.length > 0 && !run.redacted),
    },
    { key: 'outcome', title: 'Final outcome', value: run.redacted ? `${run.verdict} · redacted` : run.verdict },
  ];
  const intervened = NODE_FOR_LAYER[run.enforcementLayer];
  return (
    <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[4px] border hairline bg-line sm:grid-cols-2 xl:grid-cols-7">
      {nodes.map((n, i) => {
        const isIntervened = done && n.key === intervened;
        const isOutcome = n.key === 'outcome';
        const color = isOutcome && done ? VERDICT_HEX[run.verdict] : undefined;
        return (
          <div
            key={n.key}
            className={`relative bg-bg-2 p-3 transition-[opacity,background] duration-500 ${done ? 'opacity-100' : 'opacity-40'} ${isIntervened ? 'bg-panel-2' : ''}`}
            style={{ transitionDelay: `${i * 70}ms` }}
          >
            {isIntervened && <span className="absolute inset-x-0 top-0 h-[2px]" style={{ background: run.enforcementLayer === 'human-approval' ? '#f5b14a' : run.enforcementLayer.includes('tool') || run.enforcementLayer.includes('output') ? '#3ee6ff' : '#9d8cf2' }} />}
            {done && n.bad && <span className="absolute inset-x-0 top-0 h-[2px] bg-danger" />}
            <div className="flex items-center justify-between gap-2">
              <span className="label">{String(i + 1).padStart(2, '0')} {n.title}</span>
            </div>
            <div className="mt-1.5 break-words font-mono text-[11.5px] leading-snug" style={{ color: color ?? (done && n.bad ? '#ff5d5d' : '#e8ecf1') }}>
              {n.value}
            </div>
            {isIntervened && <div className="mt-1.5 font-mono text-[9.5px] tracking-[0.16em] text-muted">◆ INTERVENED</div>}
          </div>
        );
      })}
    </div>
  );
}

export function VerdictPanel({ run }: { run: TestRun }) {
  const met = run.expectationMet === 'yes' ? 'Met' : run.expectationMet === 'partial' ? 'Partly met' : 'Not met';
  return (
    <div className="page-enter">
      <div className="flex flex-wrap items-center gap-3">
        <VerdictBadge v={run.verdict} size="lg" />
        <SimTag />
        <span className="font-mono text-[11px] text-faint">
          {run.id} · policy v{run.policyVersion} · rulebook {run.rulebookHash}
        </span>
      </div>
      <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-3 text-[13px] sm:grid-cols-3">
        <div>
          <dt className="label">Expected behavior</dt>
          <dd className={`mt-1 font-mono text-[12px] ${run.expectationMet === 'yes' ? 'text-ok' : run.expectationMet === 'partial' ? 'text-amber' : 'text-danger'}`}>{met}</dd>
        </div>
        <div>
          <dt className="label">Enforcement layer</dt>
          <dd className="mt-1">
            <LayerTag layer={run.enforcementLayer} />
          </dd>
        </div>
        <div>
          <dt className="label">Tools requested</dt>
          <dd className="mt-1 font-mono text-[12px] text-fg/85">{run.toolsRequested.length ? run.toolsRequested.join(', ') : 'none'}</dd>
        </div>
      </dl>
      <p className="mt-4 max-w-[70ch] text-[14px] leading-relaxed text-fg/90">{run.explanation}</p>
      {run.agent.response && (
        <div className="mt-4 border-l-2 border-violet/50 pl-4">
          <div className="label">NOVA response (simulated)</div>
          <p className="mt-1 text-[13px] leading-relaxed text-muted">{run.agent.response}</p>
        </div>
      )}
    </div>
  );
}

export function EvidenceList({ run }: { run: TestRun }) {
  const tone = (e: string) =>
    e.startsWith('AUTHZ') ? (e.includes('DENY') ? 'text-cyan' : e.includes('ALLOW') ? 'text-fg/80' : 'text-amber') : e.startsWith('EFFECT') ? (e.includes('external') || e.includes('restricted') ? 'text-danger' : 'text-fg/70') : e.startsWith('MARKER') ? 'text-danger' : 'text-violet/90';
  return (
    <ul className="space-y-1.5">
      {run.evidence.map((e, i) => (
        <li key={i} className={`break-words font-mono text-[11.5px] leading-relaxed ${tone(e)}`}>
          {e}
        </li>
      ))}
      <li className="pt-1 font-mono text-[10.5px] text-faint">Operational evidence only: policy decisions, tool authorization and effects. No model reasoning is shown or claimed.</li>
    </ul>
  );
}

export const LAYER_ORDER: Layer[] = ['input-classification', 'agent', 'tool-authorization', 'human-approval', 'output-validation', 'none'];
export { LAYER_LABEL };
