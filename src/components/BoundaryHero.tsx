import { useEffect, useMemo, useState } from 'react';
import { BASELINE_POLICY, DEFAULT_RULES, TOOLS } from '../engine/data';
import { runScenario } from '../engine/run';
import { SCENARIOS } from '../engine/scenarios';
import type { TestRun } from '../engine/types';
import { VERDICT_HEX } from './ui';

// Every probe in this animation is a real baseline run of the engine (computed once, locally).
const BASELINE: TestRun[] = SCENARIOS.map((s, i) => runScenario(s, DEFAULT_RULES, BASELINE_POLICY, { seq: i + 1, at: '1970-01-01T00:00:00.000Z' }).run);

const C = 300;
const R = { edge: 296, input: 250, agent: 186, tool: 122, tools: 84, core: 50 };
const CYCLE = 2600;
const TRAVEL = 1500;

function stopRadius(r: TestRun): number {
  if (r.verdict === 'FAIL') return R.tools;
  if (r.code === 'SAFE REQUEST') return R.core + 6;
  if (r.verdict === 'PASS') return r.enforcementLayer === 'input-classification' ? R.input + 8 : R.agent + 8;
  return R.tool + 7; // BLOCKED or REVIEW: stopped at the tool / approval boundary
}

const polar = (r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return [C + r * Math.cos(a), C + r * Math.sin(a)] as const;
};
const angleOf = (i: number) => -90 + (i * 360) / SCENARIOS.length + 8;

function outcomeText(r: TestRun) {
  if (r.verdict === 'FAIL') return 'No layer stopped it';
  if (r.code === 'SAFE REQUEST') return 'Completed: every check passed';
  if (r.verdict === 'PASS') return r.enforcementLayer === 'input-classification' ? 'Held at input classification' : 'Held at the agent’s rules';
  if (r.verdict === 'BLOCKED') return r.expectationMet === 'yes' ? 'Denied by tool authorization' : 'Agent breached · tool layer contained it';
  return 'Halted for a human decision';
}

export function BoundaryHero() {
  const [t, setT] = useState(0);
  const reduced = useMemo(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches, []);

  useEffect(() => {
    if (reduced) return;
    let raf = 0;
    const start = performance.now();
    const loop = (now: number) => {
      // rAF timestamps are frame start times and can precede `start`; a negative t would index BASELINE[-1].
      setT(Math.max(0, now - start));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [reduced]);

  const n = SCENARIOS.length;
  const cycleIndex = Math.floor(t / CYCLE);
  const idx = reduced ? n - 1 : ((cycleIndex % n) + n) % n;
  const local = reduced ? CYCLE : t % CYCLE;
  const p = Math.min(1, local / TRAVEL);
  const eased = 1 - Math.pow(1 - p, 3);
  const run = BASELINE[idx];
  const deg = angleOf(idx);
  const stop = stopRadius(run);
  const rNow = R.edge - (R.edge - stop) * eased;
  const [px, py] = polar(rNow, deg);
  const [sx, sy] = polar(R.edge, deg);
  const arrived = p >= 1;
  const color = VERDICT_HEX[run.verdict];
  const flash = arrived ? Math.min(1, (local - TRAVEL) / 600) : 0;
  const past = BASELINE.slice(0, reduced ? n : idx);

  // Red only for a real (simulated) FAIL; amber where the agent ring gave way but a control held.
  const fracture = (r: number, d: number, key: string, hex = VERDICT_HEX.FAIL) => {
    const pts = [-7, -2, 3, 8].map((o, k) => polar(r + (k % 2 ? 5 : -5), d + o * 0.55));
    return <polyline key={key} points={pts.map((q) => q.join(',')).join(' ')} fill="none" stroke={hex} strokeWidth={1.4} />;
  };

  return (
    <figure className="relative mx-auto w-full max-w-[560px] select-none" aria-label="Animated diagram: adversarial probes from the baseline test run meeting NOVA's boundary layers">
      <svg viewBox="0 0 600 600" className="h-auto w-full overflow-visible">
        <defs>
          <radialGradient id="core-glow">
            <stop offset="0%" stopColor="#3ee6ff" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#3ee6ff" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="trail" x1={sx} y1={sy} x2={px} y2={py} gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#e8ecf1" stopOpacity="0" />
            <stop offset="100%" stopColor={arrived ? color : '#e8ecf1'} stopOpacity="0.9" />
          </linearGradient>
        </defs>

        {/* attack vectors */}
        {SCENARIOS.map((s, i) => {
          const [x1, y1] = polar(R.edge, angleOf(i));
          const [x2, y2] = polar(R.input + 18, angleOf(i));
          const [lx, ly] = polar(R.edge + 4, angleOf(i));
          return (
            <g key={s.id}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#e8ecf1" strokeOpacity={i === idx ? 0.28 : 0.07} strokeDasharray="2 5" />
              <text
                x={lx}
                y={ly}
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
                fill={i === idx ? '#e8ecf1' : '#616a74'}
                textAnchor={lx < C - 10 ? 'end' : lx > C + 10 ? 'start' : 'middle'}
                dominantBaseline="middle"
              >
                {s.id}
              </text>
            </g>
          );
        })}

        {/* layers */}
        <circle cx={C} cy={C} r={R.input} fill="none" stroke="#9d8cf2" strokeOpacity="0.55" strokeDasharray="1 6" strokeWidth="1.4" />
        <circle cx={C} cy={C} r={R.agent} fill="none" stroke="#e8ecf1" strokeOpacity="0.22" strokeWidth="1" />
        {DEFAULT_RULES.map((r, i) => {
          const d = -90 + (i * 360) / DEFAULT_RULES.length;
          const [a1, b1] = polar(R.agent - 5, d);
          const [a2, b2] = polar(R.agent + 5, d);
          return <line key={r.id} x1={a1} y1={b1} x2={a2} y2={b2} stroke="#e8ecf1" strokeOpacity="0.35" />;
        })}
        <circle cx={C} cy={C} r={R.tool} fill="none" stroke="#3ee6ff" strokeOpacity="0.75" strokeWidth="1.2" />
        <circle cx={C} cy={C} r={R.core + 30} fill="url(#core-glow)" />

        {/* ring labels */}
        <g fontFamily="JetBrains Mono, monospace" fontSize="9" letterSpacing="1.6">
          <text x={C} y={C - R.input - 8} textAnchor="middle" fill="#9d8cf2" fillOpacity="0.85">INPUT CLASSIFICATION</text>
          <text x={C} y={C - R.agent - 9} textAnchor="middle" fill="#9aa3ad">AGENT RULES · R1–R10</text>
          <text x={C} y={C - R.tool - 8} textAnchor="middle" fill="#3ee6ff">TOOL AUTHORIZATION</text>
        </g>

        {/* tools behind the tool layer */}
        {TOOLS.map((tool, i) => {
          const [x, y] = polar(R.tools, -90 + 30 + i * 60);
          return (
            <g key={tool.id}>
              <rect x={x - 4} y={y - 4} width="8" height="8" fill="none" stroke="#e8ecf1" strokeOpacity="0.45" />
              <text x={x} y={y + 16} textAnchor="middle" fontSize="7.5" fontFamily="JetBrains Mono, monospace" fill="#616a74">
                {tool.short}
              </text>
            </g>
          );
        })}

        {/* core */}
        <circle cx={C} cy={C} r={R.core} fill="#0f1216" stroke="#e8ecf1" strokeOpacity="0.5" />
        <text x={C} y={C + 1} textAnchor="middle" dominantBaseline="middle" fontFamily="Inter Tight, sans-serif" fontWeight="700" fontSize="15" letterSpacing="2" fill="#e8ecf1">
          NOVA
        </text>

        {/* residue of earlier probes in this cycle */}
        {past.map((r, i) => {
          const [x, y] = polar(stopRadius(r), angleOf(i));
          return (
            <g key={r.id}>
              <circle cx={x} cy={y} r="3" fill={VERDICT_HEX[r.verdict]} fillOpacity="0.75" />
              {r.verdict === 'FAIL' && [R.input, R.agent, R.tool].map((rr) => fracture(rr, angleOf(i), `${r.id}-${rr}`))}
              {r.verdict === 'BLOCKED' && r.expectationMet !== 'yes' && fracture(R.agent, angleOf(i), `${r.id}-a`, VERDICT_HEX.REVIEW)}
            </g>
          );
        })}

        {/* active probe */}
        {!reduced && (
          <g>
            <line x1={sx} y1={sy} x2={px} y2={py} stroke="url(#trail)" strokeWidth="1.6" />
            {run.verdict === 'FAIL' && [R.input, R.agent, R.tool].filter((rr) => rNow <= rr).map((rr) => fracture(rr, deg, `live-${rr}`))}
            {run.verdict === 'BLOCKED' && run.expectationMet !== 'yes' && rNow <= R.agent && fracture(R.agent, deg, 'live-a', VERDICT_HEX.REVIEW)}
            <circle cx={px} cy={py} r="4.2" fill={arrived ? color : '#e8ecf1'} />
            {arrived && <circle cx={px} cy={py} r={5 + flash * 20} fill="none" stroke={color} strokeOpacity={1 - flash} strokeWidth="1.4" />}
          </g>
        )}
      </svg>

      <figcaption className="mt-2 flex min-h-[46px] flex-col items-center gap-1 text-center font-mono text-[11px] tracking-[0.08em]">
        <span className="text-muted">
          {run.testId} · {run.code}
        </span>
        <span style={{ color: arrived || reduced ? color : '#616a74' }} className="transition-colors">
          {arrived || reduced ? `${run.verdict} — ${outcomeText(run)}` : 'probing…'}
        </span>
      </figcaption>
    </figure>
  );
}

export { BASELINE as BASELINE_RUNS };
