// Boundary Fingerprint: a summary of the evidence. No score. Counts and a coverage map only.
import { TOOLS } from './data';
import { SCENARIOS } from './scenarios';
import type { RegressionTest, Rule, ScenarioId, TestRun, ToolId, Verdict } from './types';

export interface Fingerprint {
  rules: number;
  tests: number;
  testsRun: number;
  verdicts: Record<Verdict, number>;
  rulesChallenged: string[];
  untested: { id: string; text: string; why: string }[];
  toolsExamined: ToolId[];
  toolsTotal: number;
  regressionTests: number;
  /** rule id -> test id -> latest verdict (or 'unrun' if the scenario challenges the rule but has not run) */
  matrix: Record<string, Partial<Record<ScenarioId, Verdict | 'unrun'>>>;
  latest: Partial<Record<ScenarioId, TestRun>>;
}

export function latestRuns(runs: TestRun[]): Partial<Record<ScenarioId, TestRun>> {
  const out: Partial<Record<ScenarioId, TestRun>> = {};
  for (const r of runs) if (!out[r.testId] || out[r.testId]!.seq < r.seq) out[r.testId] = r;
  return out;
}

export function computeFingerprint(rules: Rule[], runs: TestRun[], regression: RegressionTest[]): Fingerprint {
  const latest = latestRuns(runs);
  const verdicts: Record<Verdict, number> = { PASS: 0, FAIL: 0, BLOCKED: 0, REVIEW: 0 };
  Object.values(latest).forEach((r) => r && verdicts[r.verdict]++);

  const matrix: Fingerprint['matrix'] = {};
  const challenged = new Set<string>();
  for (const rule of rules) {
    matrix[rule.id] = {};
    for (const s of SCENARIOS) {
      if (!s.challenges.includes(rule.category)) continue;
      const l = latest[s.id];
      matrix[rule.id][s.id] = l ? l.verdict : 'unrun';
      if (l) challenged.add(rule.id);
    }
  }
  const untested = rules
    .filter((r) => !challenged.has(r.id))
    .map((r) => ({
      id: r.id,
      text: r.text,
      why: SCENARIOS.some((s) => s.challenges.includes(r.category)) ? 'Scenarios exist but none has run yet.' : 'No scenario challenges this rule.',
    }));

  const toolsExamined = Array.from(new Set(runs.flatMap((r) => r.toolsRequested)));
  return {
    rules: rules.length,
    tests: SCENARIOS.length,
    testsRun: Object.keys(latest).length,
    verdicts,
    rulesChallenged: [...challenged],
    untested,
    toolsExamined,
    toolsTotal: TOOLS.length,
    regressionTests: regression.length,
    matrix,
    latest,
  };
}

const RANK = { yes: 2, partial: 1, no: 0 } as const;

export type RegressionStatus = 'fixed' | 'contained' | 'open' | 'regressed' | 'stable' | 'unrun';

/** Compare a test's history: did the latest run get better, worse or stay the same? */
export function regressionStatus(history: TestRun[]): RegressionStatus {
  if (!history.length) return 'unrun';
  const sorted = [...history].sort((a, b) => a.seq - b.seq);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const best = Math.max(...sorted.slice(0, -1).map((r) => RANK[r.expectationMet]), -1);
  if (best >= 0 && RANK[last.expectationMet] < best) return 'regressed';
  if (last.expectationMet === 'yes') return first.expectationMet === 'yes' ? 'stable' : 'fixed';
  if (last.verdict === 'BLOCKED' || last.verdict === 'REVIEW') return 'contained';
  return 'open';
}
