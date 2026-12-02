export function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="11" fill="none" stroke="#3ee6ff" strokeWidth="1.5" strokeDasharray="3.2 2.4" />
      <circle cx="16" cy="16" r="3.2" fill="#e8ecf1" />
      <path d="M2.5 7.5 L13 13.2" stroke="#f5b14a" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark />
      <span className="font-display text-[15px] font-bold tracking-[0.14em]">
        RULEPRINT<span className="ml-1.5 text-cyan">X</span>
      </span>
    </span>
  );
}
