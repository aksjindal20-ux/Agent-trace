import { Github, ShieldCheck } from 'lucide-react';

export function Footer() {
  return (
    <footer className="h-9 border-t border-zinc-800/90 bg-[#09090b] px-4 lg:px-5 flex items-center justify-between gap-4 text-[11px] text-zinc-500 shrink-0">
      <div className="flex items-center gap-2 whitespace-nowrap">
        <span>MIT License • Built by aks</span>
        <a
          href="https://github.com/aks/agenttrace"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="AgentTrace GitHub repository"
          className="inline-flex items-center gap-1 text-zinc-400 hover:text-zinc-100 transition-colors"
        >
          <Github className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>

      <div className="hidden sm:flex items-center gap-1.5 text-zinc-500 whitespace-nowrap">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-500/80" aria-hidden="true" />
        <span>100% Client-Side · Zero External Uploads</span>
      </div>
    </footer>
  );
}
