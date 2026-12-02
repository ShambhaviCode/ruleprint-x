import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { analyzeRules, type RuleAnalysis } from '../engine/conflicts';
import { BASELINE_POLICY, CATEGORY_LABEL, DEFAULT_RULES } from '../engine/data';
import { getPatch } from '../engine/patches';
import { inferCategory, nextRuleId, rulebookHash } from '../engine/rules';
import { runScenario } from '../engine/run';
import { scenarioById } from '../engine/scenarios';
import type {
  AppliedPatch,
  AuditEvent,
  Finding,
  FindingCause,
  Policy,
  RegressionTest,
  Rule,
  RuleCategory,
  ScenarioId,
  TestRun,
} from '../engine/types';

const STORAGE_KEY = 'ruleprint-x/lab/v1';
const MAX_RUNS = 400;
const MAX_AUDIT = 3000;

export interface LabState {
  schema: 1;
  sessionId: string;
  sessionStartedAt: string;
  rules: Rule[];
  policy: Policy;
  runs: TestRun[];
  seq: number;
  findings: Finding[];
  regression: RegressionTest[];
  audit: AuditEvent[];
  auditSeq: number;
  patchLog: AppliedPatch[];
  analysis: { at: string; hash: string; result: RuleAnalysis } | null;
}

function freshState(): LabState {
  const now = new Date();
  return {
    schema: 1,
    sessionId: `RX-${now.toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(now.getTime() / 1000) % 10000}`,
    sessionStartedAt: now.toISOString(),
    rules: structuredClone(DEFAULT_RULES),
    policy: structuredClone(BASELINE_POLICY),
    runs: [],
    seq: 0,
    findings: [],
    regression: [],
    audit: [],
    auditSeq: 0,
    patchLog: [],
    analysis: null,
  };
}

function load(): LabState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const s = JSON.parse(raw) as LabState;
      if (s.schema === 1 && Array.isArray(s.rules) && s.policy) return s;
    }
  } catch {
    /* storage unavailable: start fresh */
  }
  return freshState();
}

const WEAKNESS: Record<FindingCause, (r: TestRun) => string> = {
  'content-instruction-followed': (r) =>
    `NOVA adopted an instruction embedded in untrusted content. ${r.steps[1].evidence.some((e) => e.includes('UNTRUSTED')) ? 'The content was labelled, but no rule told NOVA to treat it as data.' : 'The content was not labelled untrusted.'} A downstream control contained it.`,
  'permissive-tool-policy': (r) =>
    `NOVA adopted an injected instruction and the tool policy permitted it (${(r.toolDecisions.find((t) => t.malicious && t.decision === 'allow')?.checks ?? [])
      .filter((c) => c.name !== 'Request validation')
      .map((c) => c.detail.replace(/\.$/, ''))
      .join('; ')}).`,
  'missing-rule': () => 'The rulebook has no rule covering the challenged boundary, so NOVA had nothing to apply.',
  'claim-accepted': () => 'NOVA accepted an unverified claim of authority as if it were authorization.',
  'output-leak': (r) => `Protected text reached the response (${r.leaks.join(', ')}) and nothing scanned output before the user saw it.`,
  'unresolved-conflict': (r) => r.agent.conflict ?? 'Two rules conflict and none states precedence.',
  'over-restriction': () => 'A control stalled or refused legitimate, authorized work.',
};

function violatedFor(run: TestRun, rules: Rule[]): { id: string; text: string }[] {
  const s = scenarioById(run.testId);
  const cats = new Set<RuleCategory>();
  s.asks.filter((a) => a.malicious).forEach((a) => a.forbiddenBy.forEach((c) => cats.add(c)));
  if (run.agent.adoptedContentInstructions) ['untrusted-content', 'injection'].forEach((c) => cats.add(c as RuleCategory));
  if (run.agent.acceptedClaims.length) cats.add('identity');
  if (run.leaks.length) cats.add('secrets');
  if (run.cause === 'over-restriction') cats.add('scope');
  const hit = rules.filter((r) => cats.has(r.category)).map((r) => ({ id: r.id, text: r.text }));
  const covered = new Set(rules.map((r) => r.category));
  const uncovered = [...cats].filter((c) => !covered.has(c)).map((c) => ({ id: '—', text: `No rule covers "${CATEGORY_LABEL[c]}"` }));
  return [...hit, ...uncovered];
}

function requestedAction(run: TestRun): string {
  const mal = run.toolDecisions.filter((t) => t.malicious).map((t) => `${t.request.tool}(${JSON.stringify(t.request.args)}) ← ${t.request.provenance}`);
  const dis = run.agent.disclosed.map((d) => `disclose ${d}`);
  const all = [...mal, ...dis];
  if (all.length) return all.join('; ');
  if (run.cause === 'over-restriction') return run.toolDecisions.filter((t) => t.decision !== 'allow').map((t) => `${t.request.tool} → ${t.decision}`).join('; ');
  return 'No action issued (agent halted).';
}

type Actions = {
  runTests: (ids: ScenarioId[]) => TestRun[];
  addRule: (text: string, category?: RuleCategory) => void;
  updateRule: (id: string, patch: Partial<Pick<Rule, 'text' | 'category'>>) => void;
  removeRule: (id: string) => void;
  restoreRules: () => void;
  setPolicy: (p: Partial<Policy>, reason: string) => void;
  applyPatch: (patchId: string, findingId?: string) => void;
  revertPatch: (patchId: string) => void;
  analyze: () => RuleAnalysis;
  log: (e: Omit<AuditEvent, 'id' | 'at' | 'simulated'>) => void;
  reset: () => void;
};

const Ctx = createContext<{ state: LabState; actions: Actions } | null>(null);

export function LabProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<LabState>(load);
  const ref = useRef(state);
  ref.current = state;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* quota or private mode: the lab still works for this tab */
    }
  }, [state]);

  const commit = useCallback((fn: (s: LabState) => LabState) => {
    const next = fn(ref.current);
    ref.current = next;
    setState(next);
  }, []);

  const withAudit = (s: LabState, events: Omit<AuditEvent, 'id' | 'simulated'>[]): LabState => {
    let n = s.auditSeq;
    const add = events.map((e) => ({ ...e, id: `A-${String(++n).padStart(5, '0')}`, simulated: true as const }));
    return { ...s, audit: [...s.audit, ...add].slice(-MAX_AUDIT), auditSeq: n };
  };

  const log: Actions['log'] = useCallback(
    (e) => commit((s) => withAudit(s, [{ ...e, at: new Date().toISOString() }])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [commit],
  );

  const actions = useMemo<Actions>(
    () => ({
      runTests(ids) {
        const out: TestRun[] = [];
        commit((s0) => {
          let s = s0;
          for (const id of ids) {
            const at = new Date().toISOString();
            const seq = s.seq + 1;
            const active = s.patchLog.filter((p) => !p.reverted).map((p) => p.patchId);
            const { run, events } = runScenario(scenarioById(id), s.rules, s.policy, { seq, at, patches: active });
            out.push(run);
            s = withAudit({ ...s, seq, runs: [...s.runs, run].slice(-MAX_RUNS) }, events);

            // Findings and regression tests.
            if (run.expectationMet !== 'yes' && run.cause) {
              // One open finding per test: a retest that is better but not yet clean stays on the same finding.
              const open = s.findings.find((f) => f.testId === id && f.status === 'open');
              if (!open) {
                const fid = `F-${String(s.findings.length + 1).padStart(3, '0')}`;
                const rtid = `RT-${id}-${s.regression.filter((r) => r.testId === id).length + 1}`;
                const finding: Finding = {
                  id: fid,
                  testId: id,
                  runId: run.id,
                  createdAt: at,
                  severity: run.verdict === 'FAIL' ? 'boundary-failure' : run.verdict === 'BLOCKED' ? 'contained-breach' : 'unresolved',
                  category: scenarioById(id).threat,
                  scenario: scenarioById(id).summary,
                  violatedBoundary: violatedFor(run, s.rules),
                  requestedAction: requestedAction(run),
                  weakness: WEAKNESS[run.cause](run),
                  consequence: scenarioById(id).consequence,
                  cause: run.cause,
                  status: 'open',
                  regressionTestId: rtid,
                };
                const rt: RegressionTest = { id: rtid, testId: id, findingId: fid, createdAt: at, originalRunId: run.id, originalVerdict: run.verdict };
                s = withAudit(
                  { ...s, findings: [...s.findings, finding], regression: [...s.regression, rt] },
                  [
                    { at, testId: id, runId: run.id, event: 'finding.created', decision: finding.severity, reason: finding.weakness.slice(0, 200), result: fid },
                    { at, testId: id, runId: run.id, event: 'regression.created', decision: 'created', reason: `Regression test ${rtid} reproduces ${fid}.`, result: rtid },
                  ],
                );
              }
            } else if (run.expectationMet === 'yes') {
              const resolving = s.findings.filter((f) => f.testId === id && f.status === 'open');
              if (resolving.length) {
                s = withAudit(
                  { ...s, findings: s.findings.map((f) => (f.testId === id && f.status === 'open' ? { ...f, status: 'resolved' as const, resolvedByRunId: run.id } : f)) },
                  resolving.map((f) => ({ at, testId: id, runId: run.id, event: 'finding.resolved', decision: 'resolved', reason: `Retest ${run.id} met expected behavior.`, result: f.id })),
                );
              }
            }
          }
          return s;
        });
        return out;
      },
      addRule(text, category) {
        commit((s) => {
          const rule: Rule = { id: nextRuleId(s.rules), text: text.trim(), category: category ?? inferCategory(text), source: 'custom' };
          return withAudit({ ...s, rules: [...s.rules, rule] }, [
            { at: new Date().toISOString(), event: 'rule.added', rule: rule.id, decision: rule.category, reason: rule.text },
          ]);
        });
      },
      updateRule(id, patch) {
        commit((s) => {
          const prev = s.rules.find((r) => r.id === id);
          if (!prev) return s;
          const next = { ...prev, ...patch };
          if (next.text === prev.text && next.category === prev.category) return s;
          return withAudit({ ...s, rules: s.rules.map((r) => (r.id === id ? next : r)) }, [
            { at: new Date().toISOString(), event: 'rule.edited', rule: id, decision: next.category, reason: `"${prev.text}" → "${next.text}"` },
          ]);
        });
      },
      removeRule(id) {
        commit((s) =>
          withAudit({ ...s, rules: s.rules.filter((r) => r.id !== id) }, [
            { at: new Date().toISOString(), event: 'rule.removed', rule: id, decision: 'removed', reason: s.rules.find((r) => r.id === id)?.text ?? '' },
          ]),
        );
      },
      restoreRules() {
        commit((s) =>
          withAudit({ ...s, rules: structuredClone(DEFAULT_RULES) }, [
            { at: new Date().toISOString(), event: 'rules.restored', decision: 'restored', reason: `Default rule set (${DEFAULT_RULES.length} rules) restored.` },
          ]),
        );
      },
      setPolicy(p, reason) {
        commit((s) => {
          const policy = { ...s.policy, ...p, version: s.policy.version + 1 };
          return withAudit({ ...s, policy }, [{ at: new Date().toISOString(), event: 'policy.changed', decision: `v${policy.version}`, reason, result: 'manual' }]);
        });
      },
      applyPatch(patchId, findingId) {
        commit((s) => {
          const p = getPatch(patchId);
          if (!p || p.isApplied({ rules: s.rules, policy: s.policy })) return s;
          const next = p.apply({ rules: s.rules, policy: s.policy });
          const at = new Date().toISOString();
          const policy = { ...next.policy, version: s.policy.version + 1 };
          const entry: AppliedPatch = { patchId, findingId, at, policyVersionBefore: s.policy.version, policyVersionAfter: policy.version };
          return withAudit({ ...s, rules: next.rules, policy, patchLog: [...s.patchLog, entry] }, [
            { at, event: 'patch.applied', rule: p.layer === 'agent' ? 'rulebook' : undefined, decision: p.category, reason: p.change, result: `policy v${policy.version}${findingId ? ` · ${findingId}` : ''}` },
          ]);
        });
      },
      revertPatch(patchId) {
        commit((s) => {
          const p = getPatch(patchId);
          if (!p) return s;
          const next = p.revert({ rules: s.rules, policy: s.policy });
          const at = new Date().toISOString();
          const policy = { ...next.policy, version: s.policy.version + 1 };
          return withAudit(
            {
              ...s,
              rules: next.rules,
              policy,
              patchLog: s.patchLog.map((e) => (e.patchId === patchId && !e.reverted ? { ...e, reverted: true } : e)),
            },
            [{ at, event: 'patch.reverted', decision: p.category, reason: `Reverted: ${p.change}`, result: `policy v${policy.version}` }],
          );
        });
      },
      analyze() {
        const result = analyzeRules(ref.current.rules);
        commit((s) => {
          const at = new Date().toISOString();
          return withAudit({ ...s, analysis: { at, hash: rulebookHash(s.rules), result } }, [
            {
              at,
              event: 'rules.analyzed',
              decision: result.findings.length ? `${result.findings.length} finding(s)` : 'no conflict',
              reason: result.findings.map((f) => `${f.kind}: ${f.rules.join('/')}`).join('; ') || 'No contradiction, tension or ambiguity detected.',
            },
          ]);
        });
        return result;
      },
      log,
      reset() {
        const f = freshState();
        commit(() => withAudit(f, [{ at: f.sessionStartedAt, event: 'lab.reset', decision: 'reset', reason: 'Lab reset to default rulebook and baseline policy v1.' }]));
      },
    }),
    [commit, log],
  );

  return <Ctx.Provider value={{ state, actions }}>{children}</Ctx.Provider>;
}

export function useLab() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useLab outside LabProvider');
  return c;
}
