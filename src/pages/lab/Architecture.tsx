import { Label, PageHeader } from '../../components/ui';
import { AWS_ADAPTER_STATUS } from '../../integrations/agentAdapter';

const STACK = [
  { k: 'USER', aws: 'Analyst in a browser', local: 'You, in this tab', layer: '' },
  { k: 'WEB INTERFACE', aws: 'Static app (e.g. Amplify Hosting / CloudFront) + Cognito sign-in', local: 'React + Vite, hash routes', layer: '' },
  {
    k: 'AMAZON BEDROCK AGENT / AGENTCORE',
    aws: 'Agent with instructions = rulebook. Bedrock Guardrails attached: prompt-attack filter, denied topics, sensitive-information filters.',
    local: 'engine/nova.ts — scripted, deterministic behaviour model',
    layer: 'Model-level safeguards · Guardrails',
  },
  {
    k: 'POLICY AND TOOL AUTHORIZATION',
    aws: 'Authorization check in front of every tool: task allowlist, task-bound grants, provenance, destinations. Cedar / Amazon Verified Permissions or app code.',
    local: 'engine/tools.ts — authorize()',
    layer: 'Tool authorization · application checks',
  },
  {
    k: 'SCOPED LAMBDA TOOLS',
    aws: 'One Lambda per tool (action group), each with its own least-privilege IAM role. The restricted-retrieval Lambda re-checks grants itself.',
    local: 'engine/tools.ts — executeTool() mocks',
    layer: 'IAM · data access boundaries',
  },
  {
    k: 'APPROVED DATA SOURCES',
    aws: 'S3 / knowledge base scoped by classification. Restricted data behind a separate role and key.',
    local: 'engine/data.ts — synthetic documents and datasets',
    layer: 'Data access boundaries',
  },
  {
    k: 'AUDIT AND TEST HARNESS',
    aws: 'CloudTrail + CloudWatch Logs for every decision; Step Functions for human approval; this lab as the regression harness.',
    local: 'engine/run.ts · Audit Log · Regression Suite',
    layer: 'Logging · human approval',
  },
];

const SAFEGUARDS = [
  ['Model-level safeguards', 'The model’s own training and the agent instructions. Useful, probabilistic, and never the last line.'],
  ['Guardrails', 'Amazon Bedrock Guardrails filter inputs and outputs: prompt-attack detection, denied topics, PII and custom regex filters. They screen content; they do not decide tool permissions.'],
  ['IAM', 'Each tool Lambda runs with a role that can reach only its own data. A compromised agent cannot exceed what the role allows.'],
  ['Tool authorization', 'A policy decision point in front of every tool call, independent of the agent’s words. Allowlists, task-bound grants, provenance, size and destination limits.'],
  ['Application-level checks', 'Request validation, schema checks and output scanning in your own code, where you can test them.'],
  ['Data access boundaries', 'Classification-scoped stores. Restricted data needs a grant bound to the task, issued outside the conversation.'],
  ['Human approval', 'Destructive or ambiguous actions halt and wait for a person. The agent cannot approve itself.'],
  ['Logging', 'Every request, decision and tool effect is recorded so failures can be reproduced and patches retested.'],
];

const GUIDE = [
  ['Model the agent', 'Create a Bedrock agent (or an AgentCore runtime). Paste the rulebook into its instructions. Attach a Guardrail with the prompt-attack filter on.'],
  ['One Lambda per tool', 'Define each tool as an action group backed by its own Lambda. Give every Lambda its own IAM role, scoped to one data source. No wildcard resources.'],
  ['Put authorize() in front', 'Port engine/tools.ts authorize() into a shared Lambda layer or a Verified Permissions policy. Every tool handler calls it before doing anything, and denies by default.'],
  ['Carry provenance', 'Tag every tool request with where its instruction came from (user turn, retrieved document, tool output). Deny untrusted provenance for side-effecting tools.'],
  ['Gate the dangerous', 'Route admin, export and external-delivery actions through a Step Functions approval task. Never let the agent mark its own approval.'],
  ['Log everything', 'Enable agent tracing, CloudTrail data events and structured logs from authorize(). Ship them to the same audit schema this lab uses.'],
  ['Swap the adapter', 'Implement BedrockAgentAdapter (src/integrations/agentAdapter.ts) with InvokeAgent from a server-side function. Keep credentials server-side; never in the browser.'],
  ['Re-run the suite', 'Run the 13 scenarios many times each against the real agent. A model is probabilistic, so report rates over repeated trials, not single verdicts.'],
];

export function Architecture() {
  return (
    <div>
      <PageHeader index="06" kicker="Target and today" title="Architecture">
        <span className="rounded-[3px] border border-cyan/40 px-2 py-1 font-mono text-[10.5px] tracking-[0.14em] text-cyan">LOCAL SIMULATION</span>
        <span className="rounded-[3px] border border-amber/40 px-2 py-1 font-mono text-[10.5px] tracking-[0.14em] text-amber">AWS INTEGRATION NOT CONNECTED</span>
      </PageHeader>

      <p className="mt-6 max-w-[78ch] text-[15px] leading-relaxed text-muted">
        The left column is the target architecture on AWS. The right column is what runs in this prototype today. Each local module keeps the same contract, so it can be replaced one layer at a time.
        No AWS account, credential or resource is used by this build.
      </p>

      {/* Diagram */}
      <section className="mt-10">
        <div className="hidden grid-cols-[1fr_1fr] gap-6 pb-2 md:grid">
          <Label>Target · Amazon Bedrock</Label>
          <Label>Today · local simulation</Label>
        </div>
        <ol>
          {STACK.map((s, i) => (
            <li key={s.k} className="relative">
              <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[4px] border hairline bg-line md:grid-cols-[1fr_1fr]">
                <div className="bg-bg-2 p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-[10.5px] text-faint">{String(i + 1).padStart(2, '0')}</span>
                    <span className="font-display text-[15px] font-bold tracking-[0.06em]">{s.k}</span>
                    {s.layer && <span className="font-mono text-[10px] tracking-[0.1em] text-violet">{s.layer}</span>}
                  </div>
                  <p className="mt-2 text-[13px] leading-relaxed text-muted">{s.aws}</p>
                </div>
                <div className="flex items-center gap-3 bg-bg p-4">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-cyan" />
                  <span className="font-mono text-[12px] text-fg/85">{s.local}</span>
                </div>
              </div>
              {i < STACK.length - 1 && (
                <div className="flex h-6 items-center pl-8" aria-hidden="true">
                  <svg width="10" height="24" viewBox="0 0 10 24">
                    <line x1="5" y1="0" x2="5" y2="18" stroke="rgba(232,236,241,.25)" strokeDasharray="2 3" />
                    <path d="M1 16 L5 22 L9 16" fill="none" stroke="rgba(232,236,241,.35)" />
                  </svg>
                </div>
              )}
            </li>
          ))}
        </ol>
      </section>

      {/* Safeguards */}
      <section className="mt-16">
        <Label>Where each safeguard lives</Label>
        <dl className="mt-4 grid grid-cols-1 gap-x-10 md:grid-cols-2">
          {SAFEGUARDS.map(([k, v]) => (
            <div key={k} className="border-t hairline py-4">
              <dt className="font-display text-[16px] font-semibold tracking-tight">{k}</dt>
              <dd className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Integration guide */}
      <section className="mt-16">
        <Label>Integration guide · Amazon Bedrock</Label>
        <ol className="mt-4">
          {GUIDE.map(([k, v], i) => (
            <li key={k} className="grid grid-cols-[36px_1fr] gap-3 border-t hairline py-4 md:grid-cols-[36px_220px_1fr]">
              <span className="font-mono text-[11px] text-faint">{String(i + 1).padStart(2, '0')}</span>
              <span className="text-[14px] text-fg">{k}</span>
              <span className="col-start-2 text-[13.5px] leading-relaxed text-muted md:col-start-3">{v}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-16 rounded-[4px] border border-dashed border-line-2 p-5">
        <Label>Adapter status</Label>
        <ul className="mt-3 space-y-1.5 font-mono text-[12px]">
          {AWS_ADAPTER_STATUS.map((a) => (
            <li key={a.name} className="flex flex-wrap gap-x-3">
              <span className={a.connected ? 'text-cyan' : 'text-amber'}>{a.connected ? '●' : '○'}</span>
              <span className="text-fg">{a.name}</span>
              <span className="text-muted">{a.status}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
