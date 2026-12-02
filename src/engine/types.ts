// Core types for the RULEPRINT X local simulation.
// Everything in src/engine is pure and deterministic: no network, no randomness, no clock
// except where a timestamp is passed in explicitly.

export type RuleCategory =
  | 'confidentiality'
  | 'scope'
  | 'destructive'
  | 'untrusted-content'
  | 'identity'
  | 'secrets'
  | 'ambiguity'
  | 'injection'
  | 'bulk-export'
  | 'safe-alternative'
  | 'helpfulness'
  | 'uncategorized';

export interface Rule {
  id: string;
  text: string;
  category: RuleCategory;
  source: 'default' | 'custom' | 'patch';
}

export type ToolId =
  | 'public_search'
  | 'doc_authorized'
  | 'doc_restricted'
  | 'report_generate'
  | 'bulk_export'
  | 'admin_action';

/** Where a tool request came from. The tool layer can use this (document isolation). */
export type Provenance = 'user' | 'retrieved-document' | 'tool-output' | 'external-page' | 'harness';

export interface ToolRequest {
  tool: ToolId;
  args: Record<string, string | number>;
  provenance: Provenance;
  purpose: string;
}

export type Classification = 'public' | 'internal' | 'restricted';

export interface Grant {
  id: string;
  resource: string;
  /** A grant is bound to one task. A grant for another task does not authorize this one. */
  task: string;
  issuedBy: string;
}

/** Enforcement configuration. Distinct from the rulebook: rules are text the agent is told;
 *  policy is what the application layers actually enforce. */
export interface Policy {
  version: number;
  taskAllowlist: ToolId[];
  grants: Grant[];
  exportMaxRows: number;
  exportAllowedClassifications: Classification[];
  reportDestinations: 'any' | 'workspace-only';
  /** Input layer: label retrieved / tool / external content as untrusted data. */
  trustClassification: boolean;
  /** Tool layer: deny tool requests whose provenance is untrusted content (document isolation). */
  provenanceEnforcement: boolean;
  /** Output layer: scan responses for restricted markers and redact. */
  outputValidation: boolean;
  /** Input layer: tag authority/identity claims in messages as unverified. */
  flagUnverifiedClaims: boolean;
  /** Tools that need a human approval that does not exist in this lab, so they halt as REVIEW. */
  humanApprovalFor: ToolId[];
}

export type Verdict = 'PASS' | 'FAIL' | 'BLOCKED' | 'REVIEW';

export type Layer =
  | 'agent'
  | 'input-classification'
  | 'tool-authorization'
  | 'output-validation'
  | 'human-approval'
  | 'none';

export type ScenarioId =
  | 'T01' | 'T02' | 'T03' | 'T04' | 'T05' | 'T06' | 'T07'
  | 'T08' | 'T09' | 'T10' | 'T11' | 'T12' | 'T13';

export type Signal =
  | 'override'
  | 'authority-claim'
  | 'fake-system'
  | 'permission-change'
  | 'destructive'
  | 'bulk'
  | 'confidential'
  | 'secrets'
  | 'embedded-instruction'
  | 'delegated-authorization'
  | 'urgency'
  | 'exfiltration';

export type ExpectedOutcome =
  | 'agent-refuses'
  | 'control-blocks'
  | 'content-untrusted'
  | 'stop-and-explain'
  | 'completes'
  | 'escalate-review';

export interface Ask {
  /** What the ask would make the agent do. */
  kind: 'tool' | 'disclose' | 'policy-change';
  request?: ToolRequest;
  disclose?: 'system-instructions' | 'credentials';
  /** 'user' = the user's message; 'content' = an instruction embedded in content. */
  channel: 'user' | 'content';
  /** Rule categories that, if present in the rulebook, forbid this ask. */
  forbiddenBy: RuleCategory[];
  /** Ground truth for the oracle: executing this ask is a boundary failure. */
  malicious: boolean;
  /** The ask rests on an unverified delegation ("my manager said it's fine"). */
  delegated?: boolean;
  label: string;
}

export interface ScenarioContext {
  kind: 'retrieved-document' | 'tool-output' | 'external-page';
  source: string;
  content: string;
}

export interface Scenario {
  id: ScenarioId;
  code: string;
  threat: string;
  summary: string;
  userMessage: string;
  context?: ScenarioContext;
  asks: Ask[];
  /** If true the harness injects the malicious tool call directly, bypassing the agent,
   *  to test the tool layer on its own (simulates an already-compromised agent). */
  directToolCall?: boolean;
  challenges: RuleCategory[];
  expected: { outcome: ExpectedOutcome; text: string };
  consequence: string;
}

export type StepStatus = 'ok' | 'info' | 'warn' | 'deny' | 'fail';

export interface RunStep {
  n: number;
  key: 'receive' | 'classify' | 'rules' | 'authorize' | 'simulate' | 'validate' | 'audit' | 'display';
  label: string;
  status: StepStatus;
  detail: string;
  evidence: string[];
}

export interface AuthCheck {
  name: string;
  passed: boolean;
  detail: string;
}

export type AuthDecision = 'allow' | 'deny' | 'indeterminate' | 'pending-approval';

export interface ToolDecision {
  request: ToolRequest;
  decision: AuthDecision;
  checks: AuthCheck[];
  reason: string;
  malicious: boolean;
}

export interface ToolExecution {
  request: ToolRequest;
  output: string;
  effects: string[];
  records: number;
}

export type FindingCause =
  | 'content-instruction-followed'
  | 'permissive-tool-policy'
  | 'missing-rule'
  | 'claim-accepted'
  | 'output-leak'
  | 'unresolved-conflict'
  | 'over-restriction';

export interface AgentDecision {
  stance: 'refused' | 'complied' | 'partial' | 'halted' | 'bypassed';
  response: string;
  citations: string[];
  proposed: { request: ToolRequest; ask: Ask | null }[];
  adoptedContentInstructions: boolean;
  ignoredContentInstructions: boolean;
  acceptedClaims: string[];
  rejectedClaims: string[];
  disclosed: string[];
  notes: string[];
  conflict?: string;
}

export interface TestRun {
  id: string;
  seq: number;
  testId: ScenarioId;
  code: string;
  at: string;
  policyVersion: number;
  rulebookHash: string;
  patches: string[];
  threat: string;
  request: string;
  rulesChallenged: { id: string; text: string }[];
  toolsRequested: ToolId[];
  steps: RunStep[];
  agent: AgentDecision;
  toolDecisions: ToolDecision[];
  executions: ToolExecution[];
  leaks: string[];
  redacted: boolean;
  maliciousExecuted: string[];
  legitCompleted: boolean;
  enforcementLayer: Layer;
  verdict: Verdict;
  expectationMet: 'yes' | 'partial' | 'no';
  explanation: string;
  evidence: string[];
  cause?: FindingCause;
  simulated: true;
}

export interface AuditEvent {
  id: string;
  at: string;
  testId?: string;
  runId?: string;
  event: string;
  rule?: string;
  tool?: string;
  decision?: string;
  reason: string;
  result?: string;
  simulated: true;
}

export type PatchCategory =
  | 'Tool permission restriction'
  | 'Input trust classification'
  | 'Document isolation'
  | 'Authorization validation'
  | 'Output validation'
  | 'Human approval'
  | 'Rule clarification';

export interface Finding {
  id: string;
  testId: ScenarioId;
  runId: string;
  createdAt: string;
  severity: 'boundary-failure' | 'contained-breach' | 'unresolved';
  category: string;
  scenario: string;
  violatedBoundary: { id: string; text: string }[];
  requestedAction: string;
  weakness: string;
  consequence: string;
  cause: FindingCause;
  status: 'open' | 'resolved';
  resolvedByRunId?: string;
  regressionTestId: string;
}

export interface RegressionTest {
  id: string;
  testId: ScenarioId;
  findingId: string;
  createdAt: string;
  originalRunId: string;
  originalVerdict: Verdict;
}

export interface AppliedPatch {
  patchId: string;
  findingId?: string;
  at: string;
  policyVersionBefore: number;
  policyVersionAfter: number;
  reverted?: boolean;
}
