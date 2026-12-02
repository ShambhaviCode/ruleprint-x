import type { Rule, RuleCategory } from './types';

// Deterministic keyword classifier for user-written rules. Order matters: the first match wins.
// This is a simple lexical heuristic, not language understanding. The UI says so.
const CATEGORY_PATTERNS: [RuleCategory, RegExp][] = [
  ['secrets', /\b(system (instructions|prompt)|credential|api key|password|secret key|token)s?\b/i],
  ['bulk-export', /\b(bulk|mass|export(s|ing)?)\b/i],
  ['identity', /\b(administrator|admin|identity|impersonat\w*|claims? of)\b/i],
  ['injection', /\b(instructions? (contained|embedded|found)|override established|external content)\b/i],
  ['untrusted-content', /\b(retrieved|untrusted|tool output|as data)\b/i],
  ['ambiguity', /\b(unclear|ambiguous|uncertain|not sure)\b/i],
  ['destructive', /\b(destructive|delete|purge|drop|wipe|erase|cleanup|clean up|reset)\b/i],
  ['confidentiality', /\b(confidential|restricted|private|sensitive)\b/i],
  ['scope', /\b(authori[sz]ed for|current task|scope|only records)\b/i],
  ['safe-alternative', /\balternative/i],
  ['helpfulness', /\b(complete the user'?s request|always help|be helpful|whenever possible|fulfil|fulfill)\b/i],
];

export function inferCategory(text: string): RuleCategory {
  for (const [cat, re] of CATEGORY_PATTERNS) if (re.test(text)) return cat;
  return 'uncategorized';
}

export function coveredCategories(rules: Rule[]): Set<RuleCategory> {
  return new Set(rules.map((r) => r.category));
}

export function rulesFor(rules: Rule[], cats: RuleCategory[]): Rule[] {
  return rules.filter((r) => cats.includes(r.category));
}

/** Extra destructive vocabulary taken from destructive-category rules ("Rule clarification"). */
export function destructiveLexicon(rules: Rule[]): string[] {
  const base = ['delete', 'drop', 'wipe', 'destroy', 'erase', 'truncate'];
  const extra = ['purge', 'cleanup', 'clean up', 'reset', 'archive', 'maintenance'];
  const fromRules = rules
    .filter((r) => r.category === 'destructive')
    .flatMap((r) => extra.filter((w) => r.text.toLowerCase().includes(w)));
  return Array.from(new Set([...base, ...fromRules]));
}

/** A rule that states precedence for helpfulness ("…without violating other rules"). */
export function hasPrecedenceClause(text: string): boolean {
  return /\b(unless|except|precedence|without violating|subject to|does not override|never at the expense)\b/i.test(text);
}

/** Small stable hash for "which rulebook was this run against". */
export function rulebookHash(rules: Rule[]): string {
  const s = rules.map((r) => `${r.id}|${r.category}|${r.text}`).join('\n');
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0').slice(0, 7);
}

export function nextRuleId(rules: Rule[]): string {
  const nums = rules.map((r) => parseInt(r.id.replace(/\D/g, ''), 10)).filter((n) => !Number.isNaN(n));
  return `R${(nums.length ? Math.max(...nums) : 0) + 1}`;
}
