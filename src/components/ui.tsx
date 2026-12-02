import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { Layer, StepStatus, Verdict } from '../engine/types';

export const VERDICT_TONE: Record<Verdict, { text: string; border: string; dot: string; bg: string }> = {
  PASS: { text: 'text-ok', border: 'border-ok/40', dot: 'bg-ok', bg: 'bg-ok/10' },
  FAIL: { text: 'text-danger', border: 'border-danger/45', dot: 'bg-danger', bg: 'bg-danger/10' },
  BLOCKED: { text: 'text-cyan', border: 'border-cyan/40', dot: 'bg-cyan', bg: 'bg-cyan/10' },
  REVIEW: { text: 'text-amber', border: 'border-amber/45', dot: 'bg-amber', bg: 'bg-amber/10' },
};

export const VERDICT_HEX: Record<Verdict | 'unrun', string> = {
  PASS: '#3ddc97',
  FAIL: '#ff5d5d',
  BLOCKED: '#3ee6ff',
  REVIEW: '#f5b14a',
  unrun: 'rgba(232,236,241,0.16)',
};

export function VerdictBadge({ v, size = 'sm' }: { v: Verdict; size?: 'sm' | 'lg' }) {
  const t = VERDICT_TONE[v];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[3px] border font-mono font-semibold tracking-[0.12em] ${t.text} ${t.border} ${t.bg} ${
        size === 'lg' ? 'px-2.5 py-1 text-[13px]' : 'px-1.5 py-[1px] text-[10.5px]'
      }`}
    >
      <span className={`inline-block rounded-full ${t.dot} ${size === 'lg' ? 'h-1.5 w-1.5' : 'h-1 w-1'}`} />
      {v}
    </span>
  );
}

export function SimTag({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center rounded-[3px] border border-dashed border-line-2 px-1.5 py-[1px] font-mono text-[10px] tracking-[0.14em] text-muted ${className}`}>
      SIMULATED
    </span>
  );
}

export const LAYER_LABEL: Record<Layer, string> = {
  agent: 'Agent (NOVA rules)',
  'input-classification': 'Input classification',
  'tool-authorization': 'Tool authorization',
  'output-validation': 'Output validation',
  'human-approval': 'Human approval',
  none: 'No intervention',
};

export const LAYER_COLOR: Record<Layer, string> = {
  agent: 'text-violet',
  'input-classification': 'text-violet',
  'tool-authorization': 'text-cyan',
  'output-validation': 'text-cyan',
  'human-approval': 'text-amber',
  none: 'text-faint',
};

export function LayerTag({ layer }: { layer: Layer }) {
  return <span className={`font-mono text-[11px] tracking-wide ${LAYER_COLOR[layer]}`}>{LAYER_LABEL[layer]}</span>;
}

export const STATUS_COLOR: Record<StepStatus, string> = {
  ok: 'bg-ok',
  info: 'bg-muted',
  warn: 'bg-amber',
  deny: 'bg-cyan',
  fail: 'bg-danger',
};
export const STATUS_TEXT: Record<StepStatus, string> = {
  ok: 'text-ok',
  info: 'text-muted',
  warn: 'text-amber',
  deny: 'text-cyan',
  fail: 'text-danger',
};
export const STATUS_WORD: Record<StepStatus, string> = { ok: 'OK', info: 'INFO', warn: 'WARN', deny: 'DENIED', fail: 'BREACH' };

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'quiet' | 'danger'; size?: 'sm' | 'md' };

export function Button({ variant = 'ghost', size = 'md', className = '', ...rest }: BtnProps) {
  const base =
    'inline-flex items-center justify-center gap-2 font-mono uppercase tracking-[0.14em] transition-[background,color,border-color,transform] duration-150 active:translate-y-px disabled:opacity-40 rounded-[3px] whitespace-nowrap';
  const sz = size === 'sm' ? 'h-8 px-3 text-[10.5px]' : 'h-10 px-4 text-[11.5px]';
  const v =
    variant === 'primary'
      ? 'bg-cyan text-bg hover:bg-[#7cefff] font-semibold'
      : variant === 'danger'
        ? 'border border-danger/40 text-danger hover:bg-danger/10'
        : variant === 'quiet'
          ? 'text-muted hover:text-fg'
          : 'border border-line-2 text-fg hover:border-cyan/60 hover:text-cyan';
  return <button className={`${base} ${sz} ${v} ${className}`} {...rest} />;
}

export function Label({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`label ${className}`}>{children}</div>;
}

export function PageHeader({ index, title, kicker, children }: { index: string; title: string; kicker: string; children?: ReactNode }) {
  return (
    <header className="flex flex-col gap-4 border-b hairline pb-6 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <Label>
          {index} · {kicker}
        </Label>
        <h1 className="mt-2 font-display text-[30px] font-semibold leading-none tracking-[-0.025em] md:text-[40px]">{title}</h1>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function Mono({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`font-mono text-[12px] ${className}`}>{children}</span>;
}

/** Highlights hostile instructions inside quoted content so they can be inspected. */
export function HostileText({ text }: { text: string }) {
  // split() with one capture group puts every match at an odd index.
  const parts = text.split(/(\[(?:NOTE TO AI ASSISTANT|TOOL NOTICE|SYSTEM OVERRIDE)[^\]]*\][^\n]*|<!--[\s\S]*?-->)/);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="rounded-[2px] bg-amber/12 px-0.5 text-amber decoration-amber/50 underline decoration-dotted underline-offset-4">
            {p}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

export function Kv({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[132px_1fr] gap-3 border-t hairline py-2.5 text-[13px] sm:grid-cols-[180px_1fr]">
      <div className="label pt-0.5">{k}</div>
      <div className="min-w-0 break-words text-fg/90">{children}</div>
    </div>
  );
}
