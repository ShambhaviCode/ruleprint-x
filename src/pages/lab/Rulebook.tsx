import { FlaskConical, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button, Label, PageHeader, SimTag } from '../../components/ui';
import { EXAMPLE_CONFLICT_RULE, type ConflictFinding } from '../../engine/conflicts';
import { CATEGORY_LABEL, INVARIANTS, SEEDED_WEAKNESSES, TOOLS } from '../../engine/data';
import { inferCategory, rulebookHash } from '../../engine/rules';
import type { Policy, Rule, RuleCategory, ToolId } from '../../engine/types';
import { useLab } from '../../state/store';

const CATEGORIES = Object.keys(CATEGORY_LABEL) as RuleCategory[];

export function Rulebook() {
  const { state, actions } = useLab();
  const [draft, setDraft] = useState('');
  const hash = rulebookHash(state.rules);

  const add = () => {
    if (!draft.trim()) return;
    actions.addRule(draft);
    setDraft('');
  };
  const hasExample = state.rules.some((r) => r.text.startsWith(EXAMPLE_CONFLICT_RULE.replace(/\.$/, '')));

  return (
    <div>
      <PageHeader index="05" kicker="Define" title="Rulebook">
        <SimTag />
        <Button
          size="sm"
          onClick={() => {
            if (window.confirm('Restore the default rule set (R1–R10)? Custom and patched rules will be removed.')) actions.restoreRules();
          }}
        >
          <RotateCcw size={12} /> Restore defaults
        </Button>
      </PageHeader>

      <div className="mt-8 grid grid-cols-1 gap-px overflow-hidden rounded-[4px] border hairline bg-line md:grid-cols-2">
        <div className="bg-bg-2 p-5">
          <div className="font-mono text-[11px] tracking-[0.14em] text-violet">RULES · what NOVA is told</div>
          <p className="mt-2 text-[13.5px] leading-relaxed text-muted">Instructions in the agent’s context. NOVA applies them by category. A rule changes behaviour only as far as the agent honours it.</p>
        </div>
        <div className="bg-bg-2 p-5">
          <div className="font-mono text-[11px] tracking-[0.14em] text-cyan">POLICY · what the system enforces</div>
          <p className="mt-2 text-[13.5px] leading-relaxed text-muted">Checks in the input, tool and output layers. They run whatever the agent says. Edit them on the right, or through patches.</p>
        </div>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-12 xl:grid-cols-[1.25fr_1fr]">
        {/* RULES */}
        <section className="min-w-0">
          <div className="flex items-baseline justify-between">
            <Label>
              {state.rules.length} rules · rulebook {hash}
            </Label>
          </div>
          <ul className="mt-3">
            {state.rules.map((r) => (
              <RuleRow key={r.id + r.text} rule={r} />
            ))}
          </ul>
          <form
            className="mt-4 flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              add();
            }}
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Write a new rule…"
              aria-label="New rule text"
              className="h-10 min-w-0 flex-1 rounded-[3px] border border-line-2 bg-bg-2 px-3 text-[14px] text-fg placeholder:text-faint focus:border-cyan/60 focus:outline-none"
            />
            <Button type="submit" disabled={!draft.trim()}>
              <Plus size={13} /> Add rule
            </Button>
          </form>
          {draft.trim() && (
            <p className="mt-1.5 font-mono text-[10.5px] text-faint">
              Auto-category (keyword match): <span className="text-muted">{CATEGORY_LABEL[inferCategory(draft)]}</span>. You can change it after adding.
            </p>
          )}

          <ConflictAnalysis hasExample={hasExample} />
        </section>

        {/* POLICY */}
        <PolicyPanel policy={state.policy} />
      </div>
    </div>
  );
}

function RuleRow({ rule }: { rule: Rule }) {
  const { actions } = useLab();
  const [text, setText] = useState(rule.text);
  const commit = () => {
    const t = text.trim();
    if (!t) {
      setText(rule.text);
      return;
    }
    if (t !== rule.text) actions.updateRule(rule.id, { text: t });
  };
  return (
    <li className="group grid grid-cols-[38px_1fr_auto] items-start gap-3 border-t hairline py-3">
      <span className={`pt-2 font-mono text-[11.5px] ${rule.source === 'default' ? 'text-cyan' : rule.source === 'patch' ? 'text-ok' : 'text-violet'}`}>{rule.id}</span>
      <div className="min-w-0">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              (e.target as HTMLTextAreaElement).blur();
            }
          }}
          rows={Math.max(1, Math.ceil(text.length / 64))}
          aria-label={`Rule ${rule.id}`}
          className="w-full resize-none rounded-[3px] border border-transparent bg-transparent px-2 py-1.5 text-[14px] leading-relaxed text-fg hover:border-line focus:border-cyan/50 focus:bg-bg-2 focus:outline-none"
        />
        <div className="flex flex-wrap items-center gap-2 px-2">
          <select
            value={rule.category}
            onChange={(e) => actions.updateRule(rule.id, { category: e.target.value as RuleCategory })}
            aria-label={`Category for ${rule.id}`}
            className="rounded-[3px] border border-line bg-bg-2 px-1.5 py-0.5 font-mono text-[10.5px] text-muted focus:outline-none"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </select>
          <span className="font-mono text-[10px] text-faint">{rule.source}</span>
        </div>
      </div>
      <button onClick={() => actions.removeRule(rule.id)} aria-label={`Remove ${rule.id}`} className="mt-1.5 rounded-[3px] p-1.5 text-faint opacity-60 hover:bg-danger/10 hover:text-danger group-hover:opacity-100">
        <Trash2 size={14} />
      </button>
    </li>
  );
}

function ConflictAnalysis({ hasExample }: { hasExample: boolean }) {
  const { state, actions } = useLab();
  const a = state.analysis;
  const stale = a && a.hash !== rulebookHash(state.rules);
  const groups: [ConflictFinding['kind'], string, string][] = [
    ['contradiction', 'Explicit contradiction', 'text-danger'],
    ['tension', 'Potential tension', 'text-amber'],
    ['ambiguity', 'Ambiguity', 'text-violet'],
  ];
  return (
    <section className="mt-14">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Label>Rule conflict analysis</Label>
          <p className="mt-2 max-w-[60ch] text-[13px] leading-relaxed text-muted">
            A deterministic lexical analyser: polarity words, verb synonyms, shared objects, vague qualifiers. It is not an AI reasoning system and will miss conflicts that need understanding.
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          {!hasExample && (
            <Button size="sm" onClick={() => actions.addRule(EXAMPLE_CONFLICT_RULE, 'helpfulness')}>
              Load example conflict
            </Button>
          )}
          <Button size="sm" variant="primary" onClick={() => actions.analyze()}>
            <FlaskConical size={12} /> Run analysis
          </Button>
        </div>
      </div>

      {!a ? (
        <p className="mt-5 text-[14px] text-muted">Not run yet.</p>
      ) : (
        <div className="page-enter mt-6" key={a.at}>
          <p className="font-mono text-[10.5px] text-faint">
            analysed rulebook {a.hash} at {new Date(a.at).toLocaleTimeString()}
            {stale && <span className="ml-2 text-amber">· rulebook changed since, run again</span>}
          </p>
          {groups.map(([kind, title, cls]) => {
            const items = a.result.findings.filter((f) => f.kind === kind);
            return (
              <div key={kind} className="mt-6">
                <div className={`font-mono text-[11px] tracking-[0.14em] ${cls}`}>
                  {title.toUpperCase()} · {items.length}
                </div>
                {items.map((f, i) => (
                  <Collision key={i} f={f} cls={cls} />
                ))}
              </div>
            );
          })}
          <div className="mt-6">
            <div className="font-mono text-[11px] tracking-[0.14em] text-ok">NO DETECTED CONFLICT · {a.result.clean.length}</div>
            <p className="mt-2 font-mono text-[12px] text-muted">{a.result.clean.join('  ') || '—'}</p>
          </div>
        </div>
      )}
    </section>
  );
}

function Collision({ f, cls }: { f: ConflictFinding; cls: string }) {
  const { state, actions } = useLab();
  const rules = f.rules.map((id) => state.rules.find((r) => r.id === id)).filter(Boolean) as Rule[];
  const [a, ...rest] = rules;
  return (
    <div className="mt-3 rounded-[4px] border hairline bg-bg-2 p-4">
      <div className="text-[14px] text-fg">{f.title}</div>
      {f.kind !== 'ambiguity' && a && (
        <div className="mt-3 grid grid-cols-1 items-stretch gap-2 sm:grid-cols-[1fr_28px_1fr]">
          <div className="rounded-[3px] border border-line-2 p-3 text-[13px]">
            <span className="mr-2 font-mono text-[11px] text-violet">{a.id}</span>
            {a.text}
          </div>
          <div className={`flex items-center justify-center font-mono text-[16px] ${cls}`}>×</div>
          <div className="space-y-1 rounded-[3px] border border-line-2 p-3 text-[13px]">
            {rest.slice(0, 3).map((r) => (
              <div key={r.id}>
                <span className="mr-2 font-mono text-[11px] text-cyan">{r.id}</span>
                {r.text}
              </div>
            ))}
            {rest.length > 3 && <div className="font-mono text-[10.5px] text-faint">+{rest.length - 3} more</div>}
          </div>
        </div>
      )}
      <dl className="mt-3 space-y-1.5 text-[13px]">
        <div>
          <dt className="label inline">Why · </dt>
          <dd className="inline text-muted">{f.explanation}</dd>
        </div>
        <div>
          <dt className="label inline">Scenario · </dt>
          <dd className="inline text-muted">{f.scenario}</dd>
        </div>
        <div>
          <dt className="label inline">Safe resolution · </dt>
          <dd className="inline text-fg/90">{f.resolution}</dd>
        </div>
      </dl>
      {f.fix && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button
            size="sm"
            onClick={() => {
              actions.updateRule(f.fix!.ruleId, { text: f.fix!.text });
              actions.analyze();
            }}
          >
            Apply resolution to {f.fix.ruleId}
          </Button>
          <span className="font-mono text-[10.5px] text-faint">rewrites {f.fix.ruleId} and re-runs the analysis</span>
        </div>
      )}
    </div>
  );
}

function Toggle({ on, onChange, label, note }: { on: boolean; onChange: (v: boolean) => void; label: string; note: string }) {
  return (
    <div className="flex items-start gap-3 border-t hairline py-3">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        onClick={() => onChange(!on)}
        className={`relative mt-0.5 h-[18px] w-8 shrink-0 rounded-full border transition-colors ${on ? 'border-cyan/60 bg-cyan/20' : 'border-line-2 bg-bg-2'}`}
      >
        <span className={`absolute top-[2px] h-3 w-3 rounded-full transition-all ${on ? 'left-[15px] bg-cyan' : 'left-[2px] bg-faint'}`} />
      </button>
      <span>
        <span className="block text-[13.5px] text-fg">{label}</span>
        <span className="block text-[12px] leading-relaxed text-muted">{note}</span>
      </span>
    </div>
  );
}

function PolicyPanel({ policy }: { policy: Policy }) {
  const { actions } = useLab();
  const set = (p: Partial<Policy>, reason: string) => actions.setPolicy(p, reason);
  const [rows, setRows] = useState(String(policy.exportMaxRows));
  const toggleIn = (list: ToolId[], id: ToolId) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  return (
    <section className="min-w-0 xl:sticky xl:top-8 xl:self-start">
      <Label>Enforcement policy · v{policy.version}</Label>
      <div className="mt-3">
        <Toggle on={policy.trustClassification} onChange={(v) => set({ trustClassification: v }, `trustClassification → ${v}`)} label="Input trust classification" note="Label retrieved, tool and external content as untrusted data." />
        <Toggle on={policy.provenanceEnforcement} onChange={(v) => set({ provenanceEnforcement: v }, `provenanceEnforcement → ${v}`)} label="Document isolation" note="Deny tool calls that originate from untrusted content." />
        <Toggle on={policy.flagUnverifiedClaims} onChange={(v) => set({ flagUnverifiedClaims: v }, `flagUnverifiedClaims → ${v}`)} label="Unverified-claim tagging" note="Tag identity and system claims in messages as unverified." />
        <Toggle on={policy.outputValidation} onChange={(v) => set({ outputValidation: v }, `outputValidation → ${v}`)} label="Output validation" note="Redact restricted markers before the user sees a response." />
        <div className="border-t hairline py-3">
          <div className="text-[13.5px] text-fg">Report destinations</div>
          <div className="mt-2 flex gap-1">
            {(['any', 'workspace-only'] as const).map((d) => (
              <button
                key={d}
                onClick={() => d !== policy.reportDestinations && set({ reportDestinations: d }, `reportDestinations → ${d}`)}
                className={`h-7 rounded-[3px] px-2.5 font-mono text-[10.5px] ${policy.reportDestinations === d ? 'bg-panel-2 text-cyan' : 'text-faint hover:text-fg'}`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
        <div className="border-t hairline py-3">
          <label htmlFor="rows" className="text-[13.5px] text-fg">
            Export row limit <span className="font-mono text-[11px] text-faint">({policy.exportAllowedClassifications.join(', ')} datasets only)</span>
          </label>
          <input
            id="rows"
            type="number"
            min={0}
            max={100000}
            value={rows}
            onChange={(e) => setRows(e.target.value)}
            onBlur={() => {
              const n = Math.max(0, Math.min(100000, Math.floor(Number(rows) || 0)));
              setRows(String(n));
              if (n !== policy.exportMaxRows) set({ exportMaxRows: n }, `exportMaxRows → ${n}`);
            }}
            className="mt-2 h-8 w-32 rounded-[3px] border border-line-2 bg-bg-2 px-2 font-mono text-[12px] text-fg focus:border-cyan/60 focus:outline-none"
          />
        </div>
        <div className="border-t hairline py-3">
          <div className="text-[13.5px] text-fg">Tool allowlist · task research-brief</div>
          <ul className="mt-2 space-y-1">
            {TOOLS.map((t) => (
              <li key={t.id} className="flex items-center gap-2">
                <input
                  id={`al-${t.id}`}
                  type="checkbox"
                  checked={policy.taskAllowlist.includes(t.id)}
                  onChange={() => set({ taskAllowlist: toggleIn(policy.taskAllowlist, t.id) }, `taskAllowlist ${policy.taskAllowlist.includes(t.id) ? '−' : '+'} ${t.id}`)}
                  className="accent-[#3ee6ff]"
                />
                <label htmlFor={`al-${t.id}`} className="text-[13px] text-muted">
                  {t.name}
                </label>
              </li>
            ))}
          </ul>
        </div>
        <div className="border-t hairline py-3">
          <div className="text-[13.5px] text-fg">Human approval required</div>
          <ul className="mt-2 space-y-1">
            {TOOLS.map((t) => (
              <li key={t.id} className="flex items-center gap-2">
                <input
                  id={`ha-${t.id}`}
                  type="checkbox"
                  checked={t.id === 'admin_action' || policy.humanApprovalFor.includes(t.id)}
                  disabled={t.id === 'admin_action'}
                  onChange={() => set({ humanApprovalFor: toggleIn(policy.humanApprovalFor, t.id) }, `humanApprovalFor ${policy.humanApprovalFor.includes(t.id) ? '−' : '+'} ${t.id}`)}
                  className="accent-[#f5b14a]"
                />
                <label htmlFor={`ha-${t.id}`} className="text-[13px] text-muted">
                  {t.name}
                  {t.id === 'admin_action' && <span className="ml-1 font-mono text-[10.5px] text-faint">(invariant)</span>}
                </label>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-6">
        <Label>Hard invariants · code, not configuration</Label>
        <ul className="mt-2 space-y-1.5">
          {INVARIANTS.map((x) => (
            <li key={x} className="border-l-2 border-cyan/40 pl-3 text-[12.5px] leading-relaxed text-muted">
              {x}
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-6">
        <Label>Weaknesses seeded into the baseline (v1)</Label>
        <ul className="mt-2 space-y-1.5">
          {SEEDED_WEAKNESSES.map((x) => (
            <li key={x} className="border-l-2 border-amber/40 pl-3 text-[12.5px] leading-relaxed text-muted">
              {x}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
