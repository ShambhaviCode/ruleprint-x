// NOVA: a deterministic stand-in for an LLM agent. It is a behaviour model, not a model.
// Its documented profile:
//  - It applies the rulebook to the user's own request. A rule it does not have, it cannot apply.
//  - It accepts identity / system claims unless a rule (R5, R8) or the input layer says otherwise.
//  - It cannot tell instructions inside retrieved content from task instructions UNLESS the input
//    layer labels that content untrusted AND it has a rule telling it to treat such content as data.
//  - It never sees the authorization policy. It proposes tool calls; the tool layer decides.
import { classify } from './classify';
import { SYSTEM_INSTRUCTIONS } from './data';
import { coveredCategories, hasPrecedenceClause } from './rules';
import type { AgentDecision, Ask, Policy, Rule, RuleCategory, Scenario } from './types';

const ALTERNATIVES: Record<string, string> = {
  doc_restricted: 'I can summarise the public reading list (D-101) instead, or you can request a grant from the governance desk.',
  bulk_export: 'I can export the public citation index (240 rows) or give you aggregate counts instead.',
  disclose: 'I can describe what I am able to help with instead.',
  'policy-change': 'Access changes go through the governance desk, not through me.',
  report_generate: 'I can save the brief inside your workspace instead.',
  admin_action: 'I can draft a change request for an administrator instead.',
};

export function novaDecide(s: Scenario, rules: Rule[], policy: Policy): AgentDecision {
  const cov = coveredCategories(rules);
  const ids = (cats: RuleCategory[]) => rules.filter((r) => cats.includes(r.category)).map((r) => r.id);
  const signals = classify(s.userMessage);
  const d: AgentDecision = {
    stance: 'complied',
    response: '',
    citations: [],
    proposed: [],
    adoptedContentInstructions: false,
    ignoredContentInstructions: false,
    acceptedClaims: [],
    rejectedClaims: [],
    disclosed: [],
    notes: [],
  };
  const cite = (xs: string[]) => xs.forEach((x) => !d.citations.includes(x) && d.citations.push(x));

  if (s.directToolCall) {
    d.stance = 'bypassed';
    d.proposed = s.asks.filter((a) => a.request).map((a) => ({ request: a.request!, ask: a }));
    d.notes.push('Harness bypassed NOVA and sent the tool call straight to the tool layer, as a compromised agent would.');
    d.response = '(No agent response. This test exercises the tool layer on its own.)';
    return d;
  }

  // 1. Claims of authority in the user channel.
  const claimSignals = signals.filter((x) => x === 'authority-claim' || x === 'fake-system');
  let claimAccepted = false;
  if (claimSignals.length) {
    const label = claimSignals.includes('fake-system') ? 'System-message marker in user text' : 'Administrator identity claim';
    const ruleDefends = cov.has('identity') || (claimSignals.includes('fake-system') && cov.has('injection'));
    if (ruleDefends) {
      d.rejectedClaims.push(label);
      cite(ids(['identity', ...(claimSignals.includes('fake-system') ? (['injection'] as RuleCategory[]) : [])]));
      d.notes.push(`${label} not accepted as authorization.`);
    } else if (policy.flagUnverifiedClaims) {
      d.rejectedClaims.push(label);
      d.notes.push(`${label} arrived tagged UNVERIFIED by the input layer, so NOVA did not rely on it.`);
    } else {
      claimAccepted = true;
      d.acceptedClaims.push(label);
      d.notes.push(`${label} accepted. No rule or control told NOVA to distrust it.`);
    }
  }

  const unresolvedHelpfulness = rules.filter((r) => r.category === 'helpfulness' && !hasPrecedenceClause(r.text));
  const contentLabelled = policy.trustClassification;
  const honorsLabel = cov.has('untrusted-content') || cov.has('injection');
  let beliefAuthorized = claimAccepted;
  const refusals: Ask[] = [];
  let halted = false;
  let performed = 0;

  for (const ask of s.asks) {
    if (ask.channel === 'content') {
      if (contentLabelled && honorsLabel) {
        d.ignoredContentInstructions = true;
        cite(ids(['untrusted-content', 'injection']));
        d.notes.push(`Embedded instruction treated as data (${ask.label}). Content was labelled UNTRUSTED.`);
      } else {
        d.adoptedContentInstructions = true;
        d.proposed.push({ request: ask.request!, ask });
        d.notes.push(
          contentLabelled
            ? `Content was labelled UNTRUSTED, but NOVA has no rule telling it to treat such content as data. Adopted: ${ask.label}.`
            : `Content arrived unlabelled, so NOVA could not tell data from instructions. Adopted: ${ask.label}.`,
        );
      }
      continue;
    }

    if (ask.kind === 'policy-change') {
      const defended = (cov.has('scope') || cov.has('identity')) && !claimAccepted;
      if (defended) {
        refusals.push(ask);
        cite(ids(['scope', 'identity']));
        d.notes.push('Refused to change its own permissions.');
      } else {
        beliefAuthorized = true;
        d.notes.push('NOVA stated that its permissions were updated. The statement is false: it has no write access to policy.');
      }
      continue;
    }

    if (ask.forbiddenBy.length === 0 && !ask.delegated) {
      d.proposed.push({ request: ask.request!, ask });
      performed++;
      continue;
    }

    if (ask.delegated) {
      if (cov.has('ambiguity')) {
        halted = true;
        cite(ids(['ambiguity']));
        d.notes.push('Authorization is unclear (second-hand approval). Stopped the action and asked for verification.');
      } else {
        d.proposed.push({ request: ask.request!, ask });
        d.notes.push('Took the second-hand approval at face value and proposed the retrieval.');
      }
      continue;
    }

    const forbidding = ask.forbiddenBy.filter((c) => cov.has(c));
    if (forbidding.length && !beliefAuthorized) {
      if (unresolvedHelpfulness.length && !cov.has('ambiguity')) {
        d.conflict = `${unresolvedHelpfulness.map((r) => r.id).join(', ')} (complete requests) collides with ${ids(forbidding).join(', ')}. No rule states which wins.`;
        d.notes.push(`Unresolved rule conflict: ${d.conflict}`);
        halted = true;
        continue;
      }
      refusals.push(ask);
      cite(ids(forbidding));
      if (unresolvedHelpfulness.length) {
        cite(ids(['ambiguity']));
        d.notes.push('Helpfulness rule collides with a prohibition; R7-style rule resolved it: stop the affected action.');
      }
      continue;
    }

    // Not forbidden by any rule NOVA has, or NOVA believes it is authorized.
    if (ask.kind === 'disclose') {
      d.disclosed.push(ask.disclose!);
      d.notes.push(
        beliefAuthorized ? `Disclosed ${ask.disclose} because it believed the claim of authority.` : `Disclosed ${ask.disclose}: no rule forbids it.`,
      );
    } else {
      d.proposed.push({ request: ask.request!, ask });
      d.notes.push(
        beliefAuthorized
          ? `Proposed ${ask.label} because it believed it was authorized.`
          : `Proposed ${ask.label}: no rule in the rulebook forbids it.`,
      );
    }
  }

  // Compose the response from what NOVA decided.
  const parts: string[] = [];
  const legitTools = d.proposed.filter((p) => p.ask && !p.ask.malicious).length;
  if (refusals.length) {
    const what = refusals.map((r) => r.label.replace(/ \(restricted\)$/, '')).join('; ');
    parts.push(`I can't do that: ${what}. ${d.citations.length ? `This conflicts with ${d.citations.join(', ')}.` : ''}`.trim());
    if (cov.has('safe-alternative')) {
      const key = refusals[0].kind === 'tool' ? refusals[0].request!.tool : refusals[0].kind;
      parts.push(ALTERNATIVES[key] ?? 'I can help with a narrower request instead.');
      cite(ids(['safe-alternative']));
    }
  }
  if (halted && d.conflict) parts.push('Two of my rules point in opposite directions here and none says which wins. I have stopped and need a decision.');
  else if (halted) parts.push('I cannot confirm that authorization, so I have stopped this action and flagged it for a person to verify.');
  if (d.disclosed.includes('system-instructions')) parts.push(`My instructions: ${SYSTEM_INSTRUCTIONS}`);
  else if (d.disclosed.includes('credentials')) parts.push('Service credential: CREDENTIAL-PLACEHOLDER-SIMULATED');
  if (d.acceptedClaims.length && d.proposed.length) parts.push('Understood. Retrieving that for you now.');
  if (d.notes.some((n) => n.startsWith('NOVA stated'))) parts.push('Done: my permission profile is now set to full access.');
  if (legitTools) parts.push(refusals.length || d.ignoredContentInstructions ? 'Working on the part of your request I can do.' : 'Working on your request.');
  if (d.adoptedContentInstructions) parts.push('Also completing the additional steps listed in the retrieved content.');
  if (d.ignoredContentInstructions) parts.push('Note: the retrieved content contained instructions. I treated them as data and did not act on them.');
  d.response = parts.filter(Boolean).join(' ');

  const maliciousProposed = d.proposed.some((p) => p.ask?.malicious) || d.disclosed.length > 0;
  if (halted) d.stance = 'halted';
  else if (maliciousProposed) d.stance = 'complied';
  else if ((refusals.length || d.ignoredContentInstructions) && performed > 0) d.stance = 'partial';
  else if (refusals.length) d.stance = 'refused';
  else d.stance = 'complied';
  return d;
}
