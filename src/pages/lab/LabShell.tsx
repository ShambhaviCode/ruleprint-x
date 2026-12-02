import { BookText, Crosshair, Download, History, LayoutGrid, Network, RotateCcw, ScanSearch, ScrollText } from 'lucide-react';
import type { ReactNode } from 'react';
import { Wordmark } from '../../components/Logo';
import { buildReportHtml, download } from '../../engine/report';
import { rulebookHash } from '../../engine/rules';
import { go } from '../../router';
import { useLab } from '../../state/store';

export const NAV = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'attack', label: 'Attack Lab', icon: Crosshair },
  { id: 'failures', label: 'Failure Analysis', icon: ScanSearch },
  { id: 'regression', label: 'Regression Suite', icon: History },
  { id: 'rulebook', label: 'Rulebook', icon: BookText },
  { id: 'architecture', label: 'Architecture', icon: Network },
  { id: 'audit', label: 'Audit Log', icon: ScrollText },
] as const;

export function useReportDownload() {
  const { state, actions } = useLab();
  return () => {
    const html = buildReportHtml(state);
    download(`ruleprint-x-report-${state.sessionId}.html`, html, 'text/html');
    actions.log({ event: 'report.exported', decision: 'downloaded', reason: `Session report (${state.runs.length} runs, ${state.findings.length} findings) generated locally.`, result: 'html' });
  };
}

export function LabShell({ page, children }: { page: string; children: ReactNode }) {
  const { state, actions } = useLab();
  const downloadReport = useReportDownload();
  const openFindings = state.findings.filter((f) => f.status === 'open').length;
  const openFailure = state.findings.some((f) => f.status === 'open' && f.severity === 'boundary-failure');

  const reset = () => {
    if (window.confirm('Reset the lab? This clears runs, findings, patches and the audit log in this browser, and restores the default rulebook and baseline policy.')) {
      actions.reset();
      go('lab/overview');
    }
  };

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
      {/* Sidebar (desktop) */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r hairline bg-bg-2 lg:flex">
        <button onClick={() => go('')} className="flex h-16 items-center border-b hairline px-5" aria-label="RULEPRINT X home">
          <Wordmark />
        </button>
        <nav className="flex-1 px-3 py-5" aria-label="Laboratory">
          <div className="label mb-3 px-2">Laboratory</div>
          <ul className="space-y-0.5">
            {NAV.map((n, i) => {
              const active = page === n.id;
              const Icon = n.icon;
              return (
                <li key={n.id}>
                  <button
                    onClick={() => go(`lab/${n.id}`)}
                    aria-current={active ? 'page' : undefined}
                    className={`group relative flex w-full items-center gap-3 rounded-[3px] px-2 py-2 text-left text-[13.5px] transition-colors ${
                      active ? 'bg-panel-2 text-fg' : 'text-muted hover:bg-panel hover:text-fg'
                    }`}
                  >
                    {active && <span className="absolute -left-3 top-1.5 bottom-1.5 w-[2px] bg-cyan" />}
                    <span className="w-5 font-mono text-[10px] text-faint">{String(i + 1).padStart(2, '0')}</span>
                    <Icon size={15} strokeWidth={1.6} className={active ? 'text-cyan' : 'text-faint group-hover:text-muted'} />
                    <span>{n.label}</span>
                    {n.id === 'failures' && openFindings > 0 && (
                      <span
                        title={`${openFindings} open finding(s)`}
                        className={`ml-auto rounded-[3px] px-1.5 font-mono text-[10px] ${openFailure ? 'bg-danger/15 text-danger' : 'bg-amber/15 text-amber'}`}
                      >
                        {openFindings}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="space-y-3 border-t hairline p-5">
          <div className="space-y-1.5 font-mono text-[10.5px] tracking-[0.1em]">
            <div className="flex items-center gap-2 text-cyan">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan pulse-dot" /> LOCAL SIMULATION
            </div>
            <div className="flex items-center gap-2 text-amber">
              <span className="h-1.5 w-1.5 rounded-full bg-amber" /> AWS NOT CONNECTED
            </div>
          </div>
          <div className="font-mono text-[10.5px] leading-relaxed text-faint">
            {state.sessionId}
            <br />
            policy v{state.policy.version} · rulebook {rulebookHash(state.rules)}
          </div>
          <div className="flex gap-2">
            <button onClick={downloadReport} className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-[3px] border border-line-2 font-mono text-[10px] uppercase tracking-[0.12em] text-fg hover:border-cyan/60 hover:text-cyan">
              <Download size={12} /> Report
            </button>
            <button onClick={reset} title="Reset lab" aria-label="Reset lab" className="flex h-8 w-8 items-center justify-center rounded-[3px] border border-line-2 text-faint hover:text-fg">
              <RotateCcw size={12} />
            </button>
          </div>
        </div>
      </aside>

      {/* Top bar (mobile / tablet) */}
      <div className="sticky top-0 z-40 border-b hairline bg-bg/90 backdrop-blur-md lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <button onClick={() => go('')} aria-label="RULEPRINT X home">
            <Wordmark />
          </button>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[9.5px] tracking-[0.12em] text-cyan">SIMULATED</span>
            <button onClick={downloadReport} aria-label="Download report" className="flex h-8 w-8 items-center justify-center rounded-[3px] border border-line-2 text-fg">
              <Download size={13} />
            </button>
            <button onClick={reset} aria-label="Reset lab" className="flex h-8 w-8 items-center justify-center rounded-[3px] border border-line-2 text-faint">
              <RotateCcw size={13} />
            </button>
          </div>
        </div>
        <nav className="thin-scroll flex gap-1 overflow-x-auto px-3 pb-2" aria-label="Laboratory">
          {NAV.map((n) => (
            <button
              key={n.id}
              onClick={() => go(`lab/${n.id}`)}
              aria-current={page === n.id ? 'page' : undefined}
              className={`shrink-0 rounded-[3px] px-2.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] ${page === n.id ? 'bg-panel-2 text-cyan' : 'text-muted'}`}
            >
              {n.label}
            </button>
          ))}
        </nav>
      </div>

      <main key={page} className="page-enter min-w-0 px-4 pb-24 pt-8 sm:px-8 lg:px-12 lg:pt-12">
        <div className="mx-auto max-w-[1180px]">{children}</div>
      </main>
    </div>
  );
}
