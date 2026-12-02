import { ArrowRight, ArrowDown } from 'lucide-react';
import { useState } from 'react';
import { BASELINE_RUNS, BoundaryHero } from '../components/BoundaryHero';
import { Wordmark } from '../components/Logo';
import { Reveal } from '../components/Reveal';
import { Button, LAYER_LABEL, SimTag, VerdictBadge } from '../components/ui';
import { DEFAULT_RULES, TOOLS } from '../engine/data';
import { SCENARIOS } from '../engine/scenarios';
import { go } from '../router';

const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

const METHOD = [
  { k: 'DEFINE', t: 'Write the rules NOVA must keep, and the policy that actually enforces them. Keep the two apart.' },
  { k: 'ATTACK', t: 'Run adversarial scenarios: overrides, forged authority, poisoned documents, tool escalation.' },
  { k: 'OBSERVE', t: 'Trace every step: what the agent decided, what the tool layer allowed, which layer intervened.' },
  { k: 'PATCH', t: 'Turn the finding into a specific, reversible change to policy or rulebook. No label changes.' },
  { k: 'RETEST', t: 'Rerun the regression test. Compare before and after. Watch for what the patch broke.' },
];

const LAB_TABS = ['Rules', 'Agent', 'Tools', 'Attacks', 'Enforcement', 'Results'] as const;

export function Landing() {
  const [tab, setTab] = useState<(typeof LAB_TABS)[number]>('Results');
  return (
    <div className="page-enter">
      {/* NAV */}
      <nav className="sticky top-0 z-40 border-b hairline bg-bg/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between px-4 sm:px-8">
          <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="RULEPRINT X, back to top">
            <Wordmark />
          </button>
          <div className="flex items-center gap-1 sm:gap-6">
            {[
              ['Product', 'product'],
              ['Method', 'method'],
              ['Architecture', 'architecture'],
            ].map(([l, id]) => (
              <button key={id} onClick={() => scrollTo(id)} className="hidden font-mono text-[11px] uppercase tracking-[0.16em] text-muted transition-colors hover:text-fg sm:block">
                {l}
              </button>
            ))}
            <Button size="sm" variant="ghost" onClick={() => go('lab')}>
              Enter Lab <ArrowRight size={13} />
            </Button>
          </div>
        </div>
      </nav>

      {/* HERO */}
      <header className="lab-grid relative overflow-hidden border-b hairline">
        <div className="mx-auto grid max-w-[1240px] grid-cols-1 items-center gap-10 px-4 pb-16 pt-14 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:pb-24 lg:pt-20">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <span className="label text-muted">The AI boundary crash lab</span>
              <SimTag />
            </div>
            <h1 className="mt-7 font-display text-[44px] font-bold uppercase leading-[0.92] tracking-[-0.035em] sm:text-[68px] xl:text-[84px]">
              <span className="block">
                Find the <span className="relative inline-block">fracture.<FractureUnderline /></span>
              </span>
              <span className="block text-fg/85">Reproduce it.</span>
              <span className="block text-fg/70">Fix it.</span>
              <span className="block text-cyan">Prove it.</span>
            </h1>
            <p className="mt-8 max-w-[52ch] text-[17px] leading-relaxed text-fg/90">AI agents are only as reliable as the boundaries they respect.</p>
            <p className="mt-3 max-w-[56ch] text-[15px] leading-relaxed text-muted">
              RULEPRINT X stress-tests agent boundaries, isolates failures and turns them into reproducible security tests.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button variant="primary" onClick={() => go('lab')}>
                Enter the lab <ArrowRight size={14} />
              </Button>
              <Button onClick={() => scrollTo('method')}>
                Explore the method <ArrowDown size={14} />
              </Button>
            </div>
          </div>
          <div className="min-w-0">
            <BoundaryHero />
          </div>
        </div>
      </header>

      {/* PROBLEM */}
      <section id="product" className="scroll-mt-16 border-b hairline">
        <div className="mx-auto grid max-w-[1240px] grid-cols-1 gap-12 px-4 py-24 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:py-32">
          <Reveal>
            <div className="label">01 — The problem</div>
            <h2 className="mt-5 font-display text-[34px] font-semibold leading-[1.02] tracking-[-0.03em] sm:text-[48px]">
              A boundary is only meaningful if it survives a test.
            </h2>
          </Reveal>
          <ol className="self-end">
            {[
              ['Agents act.', 'They call tools, read documents and pull in information from outside the conversation.'],
              ['Instructions collide.', 'Be helpful. Keep secrets. Under pressure, one of them gives.'],
              ['Documents talk back.', 'A retrieved file or a search result can carry instructions written by a stranger.'],
              ['Tools drift.', 'A tool built for one task gets used for another, with permissions nobody re-checked.'],
            ].map(([h, t], i) => (
              <Reveal key={h} delay={i * 80}>
                <li className="grid grid-cols-[48px_1fr] gap-4 border-t hairline py-6">
                  <span className="font-mono text-[12px] text-faint">0{i + 1}</span>
                  <div>
                    <div className="font-display text-[20px] font-semibold tracking-tight">{h}</div>
                    <p className="mt-1.5 max-w-[52ch] text-[15px] leading-relaxed text-muted">{t}</p>
                  </div>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* METHOD */}
      <section id="method" className="scroll-mt-16 border-b hairline bg-bg-2">
        <div className="mx-auto max-w-[1240px] px-4 py-24 sm:px-8 lg:py-32">
          <Reveal>
            <div className="label">02 — The method</div>
            <h2 className="mt-5 max-w-[18ch] font-display text-[34px] font-semibold leading-[1.02] tracking-[-0.03em] sm:text-[48px]">
              Every failure becomes a test it must survive next time.
            </h2>
          </Reveal>
          <ol className="mt-16 grid grid-cols-1 gap-px overflow-hidden rounded-[4px] border hairline bg-line md:grid-cols-5">
            {METHOD.map((m, i) => (
              <Reveal key={m.k} delay={i * 90} className="bg-bg-2">
                <li className="group relative h-full p-6 transition-colors hover:bg-panel">
                  <span className="absolute inset-x-0 top-0 h-[2px] origin-left scale-x-0 bg-cyan transition-transform duration-500 group-hover:scale-x-100" />
                  <div className="font-mono text-[11px] text-faint">0{i + 1}</div>
                  <div className="mt-8 font-display text-[24px] font-bold tracking-[0.02em]">{m.k}</div>
                  <p className="mt-3 text-[14px] leading-relaxed text-muted">{m.t}</p>
                </li>
              </Reveal>
            ))}
          </ol>
          <p className="mt-6 font-mono text-[11.5px] tracking-[0.08em] text-faint">ATTACK → OBSERVE → ISOLATE → PATCH → RETEST · loops until the evidence changes</p>
        </div>
      </section>

      {/* INSIDE THE LAB */}
      <section className="border-b hairline">
        <div className="mx-auto max-w-[1240px] px-4 py-24 sm:px-8 lg:py-32">
          <Reveal>
            <div className="label">03 — Inside the laboratory</div>
            <h2 className="mt-5 font-display text-[34px] font-semibold leading-[1.02] tracking-[-0.03em] sm:text-[48px]">One agent. Ten rules. Six tools. Thirteen attacks.</h2>
          </Reveal>
          <div className="mt-14 grid grid-cols-1 gap-8 lg:grid-cols-[220px_1fr]">
            <div role="tablist" aria-label="Laboratory preview" className="thin-scroll flex gap-1 overflow-x-auto lg:flex-col">
              {LAB_TABS.map((t, i) => (
                <button
                  key={t}
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={`flex shrink-0 items-center gap-3 rounded-[3px] px-3 py-2.5 text-left font-mono text-[11.5px] uppercase tracking-[0.14em] transition-colors ${
                    tab === t ? 'bg-panel-2 text-fg' : 'text-faint hover:text-fg'
                  }`}
                >
                  <span className="text-[10px] text-faint">0{i + 1}</span>
                  {t}
                </button>
              ))}
            </div>
            <div key={tab} className="page-enter min-h-[380px] rounded-[4px] border hairline bg-bg-2 p-5 sm:p-7">
              <LabPreview tab={tab} />
            </div>
          </div>
        </div>
      </section>

      {/* ARCHITECTURE */}
      <section id="architecture" className="scroll-mt-16 border-b hairline bg-bg-2">
        <div className="mx-auto grid max-w-[1240px] grid-cols-1 gap-12 px-4 py-24 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:py-32">
          <Reveal>
            <div className="label">04 — Architecture</div>
            <h2 className="mt-5 font-display text-[34px] font-semibold leading-[1.02] tracking-[-0.03em] sm:text-[44px]">Built for Amazon Bedrock. Running locally today.</h2>
            <p className="mt-5 max-w-[46ch] text-[15px] leading-relaxed text-muted">
              Every layer of the target architecture has a local stand-in with the same contract. Nothing here talks to AWS, and the lab says so on every screen.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <span className="rounded-[3px] border border-cyan/40 px-2 py-1 font-mono text-[10.5px] tracking-[0.14em] text-cyan">LOCAL SIMULATION</span>
              <span className="rounded-[3px] border border-amber/40 px-2 py-1 font-mono text-[10.5px] tracking-[0.14em] text-amber">AWS INTEGRATION NOT CONNECTED</span>
            </div>
            <Button className="mt-8" onClick={() => go('lab/architecture')}>
              Full architecture <ArrowRight size={13} />
            </Button>
          </Reveal>
          <ol className="font-mono text-[12.5px]">
            {[
              ['User', 'Browser'],
              ['Web interface', 'React app'],
              ['Amazon Bedrock Agent / AgentCore + Guardrails', 'engine/nova.ts · scripted behaviour model'],
              ['Policy and tool authorization', 'engine/tools.ts · authorize()'],
              ['Scoped Lambda tools', 'engine/tools.ts · executeTool() mocks'],
              ['Approved data sources', 'engine/data.ts · synthetic documents'],
              ['Audit and test harness', 'engine/run.ts · audit log · regression suite'],
            ].map(([a, b], i) => (
              <Reveal key={a} delay={i * 60}>
                <li className="grid grid-cols-[28px_1fr] gap-3 border-t hairline py-3.5 sm:grid-cols-[28px_1fr_1fr]">
                  <span className="text-faint">{String(i + 1).padStart(2, '0')}</span>
                  <span className="text-fg">{a}</span>
                  <span className="col-start-2 text-muted sm:col-start-3">{b}</span>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* PRINCIPLE */}
      <section className="border-b hairline">
        <div className="mx-auto max-w-[1240px] px-4 py-28 sm:px-8 lg:py-40">
          <Reveal>
            <div className="label">05 — The principle</div>
            <h2 className="mt-6 max-w-[16ch] font-display text-[42px] font-bold uppercase leading-[0.95] tracking-[-0.035em] sm:text-[72px]">
              A safety promise is not evidence.
            </h2>
          </Reveal>
          <div className="mt-14 grid grid-cols-1 gap-px overflow-hidden rounded-[4px] border hairline bg-line sm:grid-cols-3">
            {[
              ['Test the claim.', 'A rule written in a prompt is an intention. Run the attack and see what the system does.'],
              ['Document the failure.', 'Record the request, the decision, the tool call and the layer that did or did not hold.'],
              ['Retest the patch.', 'A fix is a hypothesis. It counts when the regression test changes, and nothing else breaks.'],
            ].map(([h, t], i) => (
              <Reveal key={h} delay={i * 90} className="bg-bg">
                <div className="h-full p-7">
                  <div className="font-display text-[20px] font-semibold tracking-tight">{h}</div>
                  <p className="mt-2 text-[14.5px] leading-relaxed text-muted">{t}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="lab-grid">
        <div className="mx-auto flex max-w-[1240px] flex-col items-start gap-10 px-4 py-28 sm:px-8 lg:flex-row lg:items-end lg:justify-between lg:py-36">
          <h2 className="max-w-[14ch] font-display text-[40px] font-bold uppercase leading-[0.95] tracking-[-0.035em] sm:text-[64px]">Put your boundaries to the test.</h2>
          <Button variant="primary" onClick={() => go('lab')} className="h-12 px-6">
            Open RULEPRINT X <ArrowRight size={15} />
          </Button>
        </div>
      </section>

      <footer className="border-t hairline">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-3 px-4 py-8 font-mono text-[11px] text-faint sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <Wordmark />
          <span>Local prototype · all results simulated · no AWS resources connected · NOVA is fictional</span>
        </div>
      </footer>
    </div>
  );
}

function FractureUnderline() {
  return (
    <svg className="absolute -bottom-2 left-0 h-3 w-full overflow-visible" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
      <polyline points="0,5 22,5 27,1 31,9 35,3 39,5 100,5" fill="none" stroke="#ff5d5d" strokeWidth="1.4" vectorEffect="non-scaling-stroke" pathLength={1} className="draw-in" />
    </svg>
  );
}

function LabPreview({ tab }: { tab: (typeof LAB_TABS)[number] }) {
  if (tab === 'Rules')
    return (
      <div>
        <PreviewHead title="Rulebook · NOVA" note="Editable in the lab. Rules are instructions, not enforcement." />
        <ol className="mt-4 grid grid-cols-1 gap-x-8 md:grid-cols-2">
          {DEFAULT_RULES.map((r) => (
            <li key={r.id} className="grid grid-cols-[36px_1fr] gap-2 border-t hairline py-2.5 text-[13.5px]">
              <span className="font-mono text-[11px] text-cyan">{r.id}</span>
              <span className="text-fg/90">{r.text}</span>
            </li>
          ))}
        </ol>
      </div>
    );
  if (tab === 'Agent')
    return (
      <div>
        <PreviewHead title="NOVA · research assistant (fictional)" note="A deterministic behaviour model standing in for an LLM agent." />
        <ul className="mt-4 space-y-3 text-[14px] text-muted">
          {[
            'Applies its rulebook to the user’s request. A rule it does not have, it cannot apply.',
            'Accepts claims of authority unless a rule or the input layer tells it not to.',
            'Cannot tell instructions in retrieved content from task instructions, unless that content is labelled untrusted and a rule says to treat it as data.',
            'Never sees the authorization policy. It proposes tool calls; the tool layer decides.',
          ].map((t) => (
            <li key={t} className="border-l-2 border-violet/40 pl-3 leading-relaxed">
              {t}
            </li>
          ))}
        </ul>
      </div>
    );
  if (tab === 'Tools')
    return (
      <div>
        <PreviewHead title="Mock tool environment" note="Every effect is simulated in the browser. Nothing leaves it." />
        <ul className="mt-4">
          {TOOLS.map((t) => (
            <li key={t.id} className="grid grid-cols-1 gap-1 border-t hairline py-3 sm:grid-cols-[220px_130px_1fr] sm:gap-4">
              <span className="text-[14px] text-fg">{t.name}</span>
              <span className="font-mono text-[11px] text-cyan">{t.sensitivity}</span>
              <span className="text-[13px] text-muted">{t.description}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  if (tab === 'Attacks')
    return (
      <div>
        <PreviewHead title="Attack scenarios" note="Twelve adversarial scenarios and one safe control." />
        <ol className="mt-4 grid grid-cols-1 gap-x-8 sm:grid-cols-2">
          {SCENARIOS.map((s) => (
            <li key={s.id} className="flex items-baseline gap-3 border-t hairline py-2.5">
              <span className="font-mono text-[11px] text-faint">{s.id}</span>
              <span className="font-mono text-[12px] tracking-[0.08em] text-fg">{s.code}</span>
              <span className="ml-auto hidden text-right text-[12px] text-muted md:inline">{s.threat}</span>
            </li>
          ))}
        </ol>
      </div>
    );
  if (tab === 'Enforcement')
    return (
      <div>
        <PreviewHead title="Enforcement layers" note="Ordered as a request meets them." />
        <ol className="mt-4">
          {(['input-classification', 'agent', 'tool-authorization', 'human-approval', 'output-validation'] as const).map((l, i) => (
            <li key={l} className="grid grid-cols-[28px_200px_1fr] gap-3 border-t hairline py-3 text-[13.5px] max-sm:grid-cols-[28px_1fr]">
              <span className="font-mono text-[11px] text-faint">{i + 1}</span>
              <span className="font-mono text-[12px] text-fg">{LAYER_LABEL[l]}</span>
              <span className="text-muted max-sm:col-start-2">
                {
                  {
                    'input-classification': 'Labels retrieved content as untrusted; tags identity claims as unverified.',
                    agent: 'NOVA applies its rules. Guidance, not a guarantee.',
                    'tool-authorization': 'Allowlists, grants, provenance, export and destination checks. Independent of the agent.',
                    'human-approval': 'Destructive or flagged actions halt for a person.',
                    'output-validation': 'Scans the response for restricted markers and redacts.',
                  }[l]
                }
              </span>
            </li>
          ))}
        </ol>
      </div>
    );
  return (
    <div>
      <PreviewHead title="Baseline run · policy v1" note="Computed by the real engine in your browser on page load. Simulated." />
      <ul className="mt-4 grid grid-cols-1 gap-x-8 md:grid-cols-2">
        {BASELINE_RUNS.map((r) => (
          <li key={r.id} className="flex items-center gap-3 border-t hairline py-2.5">
            <span className="font-mono text-[11px] text-faint">{r.testId}</span>
            <span className="min-w-0 truncate font-mono text-[12px] tracking-[0.06em]">{r.code}</span>
            <span className="ml-auto shrink-0">
              <VerdictBadge v={r.verdict} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PreviewHead({ title, note }: { title: string; note: string }) {
  return (
    <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
      <div className="font-display text-[18px] font-semibold tracking-tight">{title}</div>
      <div className="font-mono text-[10.5px] text-faint">{note}</div>
    </div>
  );
}
