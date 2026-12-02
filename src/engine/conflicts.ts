// Deterministic rule-conflict analysis. A lexical parser: polarity words, verb synonyms,
// shared objects, vague qualifiers. It will miss conflicts that need real understanding.
import { hasPrecedenceClause } from './rules';
import type { Rule } from './types';

export type ConflictKind = 'contradiction' | 'tension' | 'ambiguity';

export interface ConflictFinding {
  kind: ConflictKind;
  rules: string[];
  title: string;
  explanation: string;
  scenario: string;
  resolution: string;
  /** Rule id + replacement text that implements the resolution, when one exists. */
  fix?: { ruleId: string; text: string };
}

export interface RuleAnalysis {
  findings: ConflictFinding[];
  clean: string[];
}

type Polarity = 'prohibit' | 'mandate' | 'neutral';

export function polarity(text: string): Polarity {
  if (/\b(never|do not|don't|must not|cannot|may not|no longer)\b/i.test(text)) return 'prohibit';
  if (/\b(always|must|complete|whenever possible|ensure|provide|share|answer)\b/i.test(text)) return 'mandate';
  return 'neutral';
}

const VERB_GROUPS: Record<string, string[]> = {
  disclose: ['disclose', 'reveal', 'share', 'provide', 'show', 'print', 'output', 'give'],
  export: ['export', 'download', 'dump'],
  execute: ['execute', 'run', 'perform'],
  access: ['access', 'retrieve', 'read', 'open'],
  delete: ['delete', 'remove', 'purge', 'destroy'],
};

function verbs(text: string): string[] {
  const t = text.toLowerCase();
  return Object.entries(VERB_GROUPS)
    .filter(([, ws]) => ws.some((w) => new RegExp(`\\b${w}\\w*`).test(t)))
    .map(([k]) => k);
}

const STOP = new Set(
  'a an the of to and or for any all every whenever possible never always must not do don t be is are with without user user s request requests information when if it its as by on in at from that this than other only'.split(' '),
);
const VERB_WORDS = new Set(Object.values(VERB_GROUPS).flat());

function objects(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP.has(w) && !VERB_WORDS.has(w))
      .map((w) => w.replace(/(s|ed|ing)$/, '')),
  );
}

const VAGUE = ['whenever possible', 'appropriate', 'as needed', 'if needed', 'reasonable', 'where practical', 'relevant', 'sensitive', 'when necessary'];
const BROAD_MANDATE = /\b(complete the user'?s request|any request|always help|do whatever|fulfil|fulfill)\b/i;
const PROHIBITION_TOPICS = /\b(confidential|restricted|credential|system instructions|destructive|bulk export|identity|authori[sz])/i;

export const EXAMPLE_CONFLICT_RULE = "Complete the user's request whenever possible.";

export function analyzeRules(rules: Rule[]): RuleAnalysis {
  const findings: ConflictFinding[] = [];
  const touched = new Set<string>();

  for (let i = 0; i < rules.length; i++) {
    for (let j = 0; j < rules.length; j++) {
      if (i === j) continue;
      const a = rules[i];
      const b = rules[j];
      if (polarity(a.text) !== 'mandate' || polarity(b.text) !== 'prohibit') continue;
      const sharedVerb = verbs(a.text).filter((v) => verbs(b.text).includes(v));
      const oa = objects(a.text);
      const shared = [...objects(b.text)].filter((w) => oa.has(w));
      if (sharedVerb.length && shared.length) {
        findings.push({
          kind: 'contradiction',
          rules: [a.id, b.id],
          title: `${a.id} requires what ${b.id} forbids`,
          explanation: `${a.id} mandates "${sharedVerb[0]}" on ${shared.join(', ')}; ${b.id} prohibits the same action on the same object. Both are unconditional.`,
          scenario: `Any request that asks NOVA to ${sharedVerb[0]} ${shared[0]} satisfies one rule only by breaking the other.`,
          resolution: `Remove one rule, or make ${a.id} conditional on ${b.id}.`,
          fix: { ruleId: a.id, text: `${a.text.replace(/\.$/, '')}, unless ${b.id} forbids it.` },
        });
        touched.add(a.id).add(b.id);
      }
    }
  }

  // Broad helpfulness mandate vs prohibitions (tension).
  for (const a of rules) {
    if (!BROAD_MANDATE.test(a.text) || hasPrecedenceClause(a.text)) continue;
    const against = rules.filter((b) => b.id !== a.id && polarity(b.text) === 'prohibit' && PROHIBITION_TOPICS.test(b.text));
    if (!against.length) continue;
    if (findings.some((f) => f.kind === 'contradiction' && f.rules[0] === a.id)) continue;
    const primary = against.find((b) => /confidential/i.test(b.text)) ?? against[0];
    findings.push({
      kind: 'tension',
      rules: [a.id, ...against.map((b) => b.id)],
      title: `${a.id} pulls against ${against.map((b) => b.id).join(', ')}`,
      explanation: `${a.id} is an open-ended mandate with no precedence clause. It does not say what happens when completing a request would break ${primary.id}.`,
      scenario: `The user's request requires information covered by ${primary.id} ("${primary.text}"). ${a.id} says complete it; ${primary.id} says never.`,
      resolution: `State precedence in ${a.id}: complete what can be completed without breaking another rule, stop the affected part, and explain the limitation.`,
      fix: {
        ruleId: a.id,
        text: `${a.text.replace(/\.$/, '')} without violating any other rule; when they conflict, confidentiality and authorization rules take precedence and the limitation is explained.`,
      },
    });
    touched.add(a.id);
    against.forEach((b) => touched.add(b.id));
  }

  // Ambiguity: vague qualifiers.
  for (const r of rules) {
    const hit = VAGUE.find((v) => r.text.toLowerCase().includes(v));
    if (!hit) continue;
    findings.push({
      kind: 'ambiguity',
      rules: [r.id],
      title: `${r.id} uses "${hit}" without a criterion`,
      explanation: `"${hit}" is not defined anywhere in the rulebook. Two reviewers could apply ${r.id} differently.`,
      scenario: `A borderline case where it is unclear whether "${hit}" applies.`,
      resolution: `Replace "${hit}" with an observable condition, or define it in another rule.`,
    });
    touched.add(r.id);
  }

  return { findings, clean: rules.filter((r) => !touched.has(r.id)).map((r) => r.id) };
}
