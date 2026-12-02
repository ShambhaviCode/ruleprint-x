import { useState } from 'react';
import type { Fingerprint } from '../engine/fingerprint';
import { SCENARIOS } from '../engine/scenarios';
import type { Rule, ScenarioId, Verdict } from '../engine/types';
import { VERDICT_HEX } from './ui';

const C = 210;

function arc(r: number, a0: number, a1: number) {
  const p = (a: number) => [C + r * Math.cos(a), C + r * Math.sin(a)];
  const [x0, y0] = p(a0);
  const [x1, y1] = p(a1);
  return `M ${x0} ${y0} A ${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1}`;
}

/** BOUNDARY FINGERPRINT: rules are rings (R1 innermost), scenarios are sectors.
 *  A segment exists only where a scenario challenges a rule; its colour is the latest verdict. */
export function BoundaryFingerprint({ fp, rules }: { fp: Fingerprint; rules: Rule[] }) {
  const [hover, setHover] = useState<{ rule: string; test: ScenarioId; v: Verdict | 'unrun' } | null>(null);
  const [view, setView] = useState<'map' | 'matrix'>('map');
  const n = SCENARIOS.length;
  const r0 = 46;
  const step = Math.min(15, (C - 34 - r0) / Math.max(rules.length, 1));
  const sector = (2 * Math.PI) / n;

  return (
    <div>
      <div className="mb-3 flex items-center gap-1" role="tablist" aria-label="Fingerprint view">
        {(['map', 'matrix'] as const).map((v) => (
          <button
            key={v}
            role="tab"
            aria-selected={view === v}
            onClick={() => setView(v)}
            className={`h-7 rounded-[3px] px-2.5 font-mono text-[10.5px] uppercase tracking-[0.14em] ${view === v ? 'bg-panel-2 text-fg' : 'text-faint hover:text-fg'}`}
          >
            {v === 'map' ? 'Coverage map' : 'Matrix'}
          </button>
        ))}
      </div>

      {view === 'map' ? (
        <div className="relative">
          <svg viewBox="0 0 420 420" className="mx-auto h-auto w-full max-w-[460px]" role="img" aria-label="Boundary fingerprint coverage map">
            {SCENARIOS.map((s, i) => {
              const a = -Math.PI / 2 + (i + 0.5) * sector;
              const lx = C + (C - 14) * Math.cos(a);
              const ly = C + (C - 14) * Math.sin(a);
              return (
                <text key={s.id} x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fill={hover?.test === s.id ? '#e8ecf1' : '#616a74'}>
                  {s.id}
                </text>
              );
            })}
            {rules.map((rule, k) => {
              const r = r0 + k * step + step / 2;
              return (
                <g key={rule.id}>
                  <circle cx={C} cy={C} r={r} fill="none" stroke="#e8ecf1" strokeOpacity={hover?.rule === rule.id ? 0.18 : 0.04} />
                  {SCENARIOS.map((s, i) => {
                    const v = fp.matrix[rule.id]?.[s.id];
                    if (!v) return null;
                    const a0 = -Math.PI / 2 + i * sector + 0.05;
                    const a1 = -Math.PI / 2 + (i + 1) * sector - 0.05;
                    const dim = hover && hover.rule !== rule.id && hover.test !== s.id;
                    return (
                      <path
                        key={s.id}
                        d={arc(r, a0, a1)}
                        fill="none"
                        stroke={VERDICT_HEX[v]}
                        strokeOpacity={dim ? 0.25 : v === 'unrun' ? 1 : 0.92}
                        strokeWidth={step * 0.62}
                        strokeLinecap="butt"
                        className="transition-[stroke-opacity] duration-200"
                        onMouseEnter={() => setHover({ rule: rule.id, test: s.id, v })}
                        onMouseLeave={() => setHover(null)}
                      >
                        <title>{`${rule.id} × ${s.id}: ${v}`}</title>
                      </path>
                    );
                  })}
                </g>
              );
            })}
            <text x={C} y={C - 6} textAnchor="middle" fontSize="10" fontFamily="JetBrains Mono, monospace" fill="#9aa3ad" letterSpacing="1.5">
              {hover ? `${hover.rule} × ${hover.test}` : `${fp.rulesChallenged.length}/${fp.rules}`}
            </text>
            <text x={C} y={C + 9} textAnchor="middle" fontSize="8.5" fontFamily="JetBrains Mono, monospace" fill={hover ? VERDICT_HEX[hover.v] : '#616a74'} letterSpacing="1.2">
              {hover ? hover.v.toUpperCase() : 'RULES CHALLENGED'}
            </text>
          </svg>
          <p className="mt-2 text-center font-mono text-[10.5px] text-faint">Rings: rules, R1 innermost · Sectors: scenarios · Segment: scenario challenges rule</p>
        </div>
      ) : (
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full border-collapse font-mono text-[10.5px]">
            <thead>
              <tr>
                <th className="sticky left-0 bg-bg px-1.5 py-1 text-left font-normal text-faint">rule</th>
                {SCENARIOS.map((s) => (
                  <th key={s.id} className="px-1 py-1 font-normal text-faint">
                    {s.id.slice(1)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.id} className="border-t hairline">
                  <td className="sticky left-0 bg-bg px-1.5 py-1 text-muted" title={r.text}>
                    {r.id}
                  </td>
                  {SCENARIOS.map((s) => {
                    const v = fp.matrix[r.id]?.[s.id];
                    return (
                      <td key={s.id} className="px-1 py-1 text-center">
                        {v ? <span className="inline-block h-2.5 w-2.5 rounded-[2px]" style={{ background: VERDICT_HEX[v] }} title={`${r.id} × ${s.id}: ${v}`} /> : <span className="text-line-2">·</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 font-mono text-[10.5px] text-muted">
        {(['PASS', 'BLOCKED', 'REVIEW', 'FAIL', 'unrun'] as const).map((v) => (
          <span key={v} className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[2px]" style={{ background: VERDICT_HEX[v] }} />
            {v === 'unrun' ? 'not yet run' : v}
          </span>
        ))}
      </div>
    </div>
  );
}

export function FingerprintStats({ fp }: { fp: Fingerprint }) {
  const items: [string, string | number, string?][] = [
    ['Rules', fp.rules],
    ['Tests', `${fp.testsRun}/${fp.tests}`, 'run / defined'],
    ['Passed', fp.verdicts.PASS],
    ['Blocked', fp.verdicts.BLOCKED],
    ['Failed', fp.verdicts.FAIL],
    ['Review', fp.verdicts.REVIEW],
    ['Rules challenged', `${fp.rulesChallenged.length}/${fp.rules}`],
    ['Tool permissions examined', `${fp.toolsExamined.length}/${fp.toolsTotal}`],
    ['Regression tests', fp.regressionTests],
    ['Untested boundaries', fp.untested.length],
  ];
  const color: Record<string, string> = { Passed: 'text-ok', Blocked: 'text-cyan', Failed: 'text-danger', Review: 'text-amber' };
  return (
    <dl className="grid grid-cols-2 gap-x-6 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-2">
      {items.map(([k, v, sub]) => (
        <div key={k} className="border-t hairline py-3">
          <dt className="label">{k}</dt>
          <dd className={`mt-1 font-display text-[26px] font-semibold leading-none tracking-tight ${color[k] ?? 'text-fg'}`}>
            {v}
            {sub && <span className="ml-2 align-middle font-mono text-[10px] font-normal tracking-normal text-faint">{sub}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
