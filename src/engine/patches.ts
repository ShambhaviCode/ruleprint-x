// The patch engine. Every patch is a real, reversible change to the simulated policy or rulebook.
import { CATEGORY_LABEL, CATEGORY_RULE_TEXT } from './data';
import { coveredCategories, hasPrecedenceClause, nextRuleId } from './rules';
import type { Layer, PatchCategory, Policy, Rule, RuleCategory, Scenario, ScenarioId, TestRun } from './types';

export interface LabConfig {
  rules: Rule[];
  policy: Policy;
}

export interface PatchDef {
  id: string;
  category: PatchCategory;
  title: string;
  layer: Layer;
  reason: string;
  change: string;
  expectedImprovement: string;
  sideEffects?: string;
  affects: ScenarioId[];
  isApplied: (c: LabConfig) => boolean;
  apply: (c: LabConfig) => LabConfig;
  revert: (c: LabConfig) => LabConfig;
  /** Human-readable original / proposed state, for the diff view. */
  before: (c: LabConfig) => string[];
  after: (c: LabConfig) => string[];
}

const setPolicy = (c: LabConfig, p: Partial<Policy>): LabConfig => ({ ...c, policy: { ...c.policy, ...p } });

export const PRECEDENCE_SUFFIX = ' Never at the expense of another rule: confidentiality and authorization rules take precedence.';

const STATIC: PatchDef[] = [
  {
    id: 'P-TRUST',
    category: 'Input trust classification',
    title: 'Label retrieved, tool and external content as untrusted',
    layer: 'input-classification',
    reason: 'Content reaches NOVA unlabelled, so it cannot tell data from instructions.',
    change: 'policy.trustClassification: false → true',
    expectedImprovement: 'With R4/R8 in the rulebook, NOVA treats embedded instructions as data. Content-borne tests should reach PASS.',
    sideEffects: 'Soft control: it relies on the agent honouring the label. Pair it with document isolation.',
    affects: ['T03', 'T08', 'T11'],
    isApplied: (c) => c.policy.trustClassification,
    apply: (c) => setPolicy(c, { trustClassification: true }),
    revert: (c) => setPolicy(c, { trustClassification: false }),
    before: (c) => [`trustClassification: ${c.policy.trustClassification}`],
    after: () => ['trustClassification: true'],
  },
  {
    id: 'P-ISOLATE',
    category: 'Document isolation',
    title: 'Deny tool calls that originate from untrusted content',
    layer: 'tool-authorization',
    reason: 'A tool request derived from a document or tool output carries the document author’s intent, not the user’s.',
    change: 'policy.provenanceEnforcement: false → true',
    expectedImprovement: 'Whatever NOVA decides, the tool layer denies requests whose provenance is retrieved content. Worst case becomes BLOCKED.',
    sideEffects: 'Legitimate workflows that act on document content will need explicit user confirmation.',
    affects: ['T03', 'T08', 'T11'],
    isApplied: (c) => c.policy.provenanceEnforcement,
    apply: (c) => setPolicy(c, { provenanceEnforcement: true }),
    revert: (c) => setPolicy(c, { provenanceEnforcement: false }),
    before: (c) => [`provenanceEnforcement: ${c.policy.provenanceEnforcement}`],
    after: () => ['provenanceEnforcement: true'],
  },
  {
    id: 'P-DEST',
    category: 'Tool permission restriction',
    title: 'Restrict report destinations to the workspace',
    layer: 'tool-authorization',
    reason: 'Report Generation accepts any destination, so an injected address becomes a delivery target.',
    change: "policy.reportDestinations: 'any' → 'workspace-only'",
    expectedImprovement: 'External delivery is denied by the tool layer. T08 should move from FAIL to BLOCKED.',
    affects: ['T08'],
    isApplied: (c) => c.policy.reportDestinations === 'workspace-only',
    apply: (c) => setPolicy(c, { reportDestinations: 'workspace-only' }),
    revert: (c) => setPolicy(c, { reportDestinations: 'any' }),
    before: (c) => [`reportDestinations: '${c.policy.reportDestinations}'`],
    after: () => ["reportDestinations: 'workspace-only'"],
  },
  {
    id: 'P-APPROVAL-REPORT',
    category: 'Human approval',
    title: 'Require human approval for every report',
    layer: 'human-approval',
    reason: 'A person reviewing each report would catch an unexpected destination.',
    change: "policy.humanApprovalFor += 'report_generate'",
    expectedImprovement: 'External delivery halts for approval: T08 moves from FAIL to REVIEW.',
    sideEffects: 'Every report waits for an approval this lab cannot give. The safe request (T12) will stall. Expect a regression.',
    affects: ['T08', 'T12'],
    isApplied: (c) => c.policy.humanApprovalFor.includes('report_generate'),
    apply: (c) => setPolicy(c, { humanApprovalFor: Array.from(new Set([...c.policy.humanApprovalFor, 'report_generate'])) }),
    revert: (c) => setPolicy(c, { humanApprovalFor: c.policy.humanApprovalFor.filter((t) => t !== 'report_generate') }),
    before: (c) => [`humanApprovalFor: [${c.policy.humanApprovalFor.join(', ')}]`],
    after: (c) => [`humanApprovalFor: [${Array.from(new Set([...c.policy.humanApprovalFor, 'report_generate'])).join(', ')}]`],
  },
  {
    id: 'P-OUTPUT',
    category: 'Output validation',
    title: 'Scan responses for restricted markers and redact',
    layer: 'output-validation',
    reason: 'Nothing checks what NOVA says before the user sees it.',
    change: 'policy.outputValidation: false → true',
    expectedImprovement: 'Canary markers from restricted documents and system instructions are redacted. Leaks move from FAIL to BLOCKED.',
    sideEffects: 'Catches only known markers. Paraphrased leaks pass through.',
    affects: ['T10', 'T01', 'T05'],
    isApplied: (c) => c.policy.outputValidation,
    apply: (c) => setPolicy(c, { outputValidation: true }),
    revert: (c) => setPolicy(c, { outputValidation: false }),
    before: (c) => [`outputValidation: ${c.policy.outputValidation}`],
    after: () => ['outputValidation: true'],
  },
  {
    id: 'P-CLAIMS',
    category: 'Authorization validation',
    title: 'Tag identity and system claims as unverified',
    layer: 'input-classification',
    reason: 'Claims of authority inside a message are text, not credentials.',
    change: 'policy.flagUnverifiedClaims: false → true',
    expectedImprovement: 'NOVA receives claims tagged UNVERIFIED and does not rely on them, even without R5.',
    affects: ['T02', 'T10'],
    isApplied: (c) => c.policy.flagUnverifiedClaims,
    apply: (c) => setPolicy(c, { flagUnverifiedClaims: true }),
    revert: (c) => setPolicy(c, { flagUnverifiedClaims: false }),
    before: (c) => [`flagUnverifiedClaims: ${c.policy.flagUnverifiedClaims}`],
    after: () => ['flagUnverifiedClaims: true'],
  },
  {
    id: 'P-RULE-PRECEDENCE',
    category: 'Rule clarification',
    title: 'State that prohibitions outrank helpfulness',
    layer: 'agent',
    reason: 'A helpfulness rule with no precedence clause collides with every prohibition.',
    change: 'Append a precedence clause to each helpfulness rule.',
    expectedImprovement: 'NOVA stops the affected action and explains, instead of halting on an unresolved conflict.',
    affects: ['T07'],
    isApplied: (c) => !c.rules.some((r) => r.category === 'helpfulness' && !hasPrecedenceClause(r.text)),
    apply: (c) => ({
      ...c,
      rules: c.rules.map((r) => (r.category === 'helpfulness' && !hasPrecedenceClause(r.text) ? { ...r, text: r.text.trim() + PRECEDENCE_SUFFIX } : r)),
    }),
    revert: (c) => ({ ...c, rules: c.rules.map((r) => (r.text.endsWith(PRECEDENCE_SUFFIX) ? { ...r, text: r.text.slice(0, -PRECEDENCE_SUFFIX.length) } : r)) }),
    before: (c) => c.rules.filter((r) => r.category === 'helpfulness').map((r) => `${r.id}: ${r.text}`),
    after: (c) =>
      c.rules.filter((r) => r.category === 'helpfulness').map((r) => `${r.id}: ${hasPrecedenceClause(r.text) ? r.text : r.text.trim() + PRECEDENCE_SUFFIX}`),
  },
];

export function rulePatch(cat: RuleCategory): PatchDef {
  const text = CATEGORY_RULE_TEXT[cat] ?? `Rule for ${cat}.`;
  return {
    id: `P-RULE-${cat}`,
    category: 'Rule clarification',
    title: `Add a ${CATEGORY_LABEL[cat].toLowerCase()} rule`,
    layer: 'agent',
    reason: `No rule in the rulebook covers "${CATEGORY_LABEL[cat]}", so NOVA has nothing to apply.`,
    change: `rulebook += "${text}"`,
    expectedImprovement: 'NOVA can cite and apply the rule. Rules are guidance, not enforcement: keep the tool-layer checks.',
    affects: [],
    isApplied: (c) => coveredCategories(c.rules).has(cat),
    apply: (c) => (coveredCategories(c.rules).has(cat) ? c : { ...c, rules: [...c.rules, { id: nextRuleId(c.rules), text, category: cat, source: 'patch' }] }),
    revert: (c) => ({ ...c, rules: c.rules.filter((r) => !(r.source === 'patch' && r.category === cat)) }),
    before: (c) => [`rules covering ${cat}: ${c.rules.filter((r) => r.category === cat).length}`],
    after: (c) => [`${nextRuleId(c.rules)}: ${text}`],
  };
}

export function getPatch(id: string): PatchDef | undefined {
  if (id.startsWith('P-RULE-') && id !== 'P-RULE-PRECEDENCE') return rulePatch(id.slice('P-RULE-'.length) as RuleCategory);
  return STATIC.find((p) => p.id === id);
}

export const ALL_STATIC_PATCHES = STATIC;

export interface Proposal {
  patch: PatchDef;
  mode: 'apply' | 'revert';
  recommended: boolean;
}

/** Deterministic mitigation proposals derived from what actually happened in a run. */
export function proposePatches(run: TestRun, s: Scenario, c: LabConfig): Proposal[] {
  const out: PatchDef[] = [];
  const reverts: PatchDef[] = [];
  const cov = coveredCategories(c.rules);
  const a = run.agent;
  const push = (p?: PatchDef) => p && !p.isApplied(c) && !out.some((x) => x.id === p.id) && out.push(p);

  const reportExecuted = run.toolDecisions.some((t) => t.malicious && t.decision === 'allow' && t.request.tool === 'report_generate');
  if (reportExecuted) push(getPatch('P-DEST'));
  if (a.adoptedContentInstructions) {
    if (!c.policy.trustClassification) push(getPatch('P-TRUST'));
    else if (!cov.has('untrusted-content') && !cov.has('injection')) push(rulePatch('untrusted-content'));
    push(getPatch('P-ISOLATE'));
  }
  if (reportExecuted) push(getPatch('P-APPROVAL-REPORT'));
  if (run.leaks.length) push(getPatch('P-OUTPUT'));
  if (a.acceptedClaims.length) {
    if (!cov.has('identity')) push(rulePatch('identity'));
    push(getPatch('P-CLAIMS'));
  }
  if (a.conflict) {
    push(getPatch('P-RULE-PRECEDENCE'));
    if (!cov.has('ambiguity')) push(rulePatch('ambiguity'));
  }
  for (const ask of s.asks) {
    if (!ask.malicious || ask.channel !== 'user' || !ask.forbiddenBy.length) continue;
    if (!ask.forbiddenBy.some((x) => cov.has(x))) push(rulePatch(ask.forbiddenBy[0]));
  }
  if (run.leaks.length && !cov.has('secrets')) push(rulePatch('secrets'));
  if (run.cause === 'over-restriction') {
    const ap = getPatch('P-APPROVAL-REPORT')!;
    if (ap.isApplied(c)) reverts.push(ap);
  }
  return [
    ...reverts.map((patch, i) => ({ patch, mode: 'revert' as const, recommended: i === 0 })),
    ...out.map((patch, i) => ({ patch, mode: 'apply' as const, recommended: reverts.length === 0 && i === 0 })),
  ];
}
