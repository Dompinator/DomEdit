import type { WorkspaceView } from '../types/studio';

interface TopBarProps {
  activeView: WorkspaceView;
  onChangeView: (view: WorkspaceView) => void;
  onOpenExport: () => void;
}

export function TopBar({ activeView, onChangeView, onOpenExport }: TopBarProps) {
  return (
    <header className="h-14 w-full shrink-0 border-b border-[#23232b] bg-[#070709] px-5 md:px-6 flex items-center justify-between gap-8">
      {/* Zone 1: Super-recognizable uppercase razor-cut DOMEDIT brand lockup */}
      <button
        type="button"
        onClick={() => onChangeView('studio')}
        className="group inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#d4ff00] focus-visible:outline-offset-4"
      >
        <svg
          width="28"
          height="28"
          viewBox="0 0 28 28"
          fill="none"
          aria-hidden="true"
          className="shrink-0 transition-transform duration-150 group-hover:scale-105"
        >
          <path
            d="M2 5L5 2H26V23L23 26H2V5Z"
            fill="#121218"
            stroke="#D4FF00"
            strokeWidth="1.75"
          />
          <path
            d="M7 20L19 8"
            stroke="#D4FF00"
            strokeWidth="2.6"
            strokeLinecap="square"
          />
          <path
            d="M7 9.5H12.5M15.5 18.5H21"
            stroke="#F4F4F6"
            strokeWidth="2.2"
            strokeLinecap="square"
          />
        </svg>
        <span className="font-[family-name:var(--font-logo)] text-[20px] font-extrabold uppercase tracking-[0.11em] leading-none flex items-center">
          <span className="text-[#F4F4F6]">DOM</span>
          <span className="text-[#D4FF00] ml-[1px]">EDIT</span>
        </span>
      </button>

      {/* Zone 2: Clean single-line text navigation links */}
      <nav className="flex items-center gap-6 text-sm font-medium">
        <button
          type="button"
          onClick={() => onChangeView('studio')}
          className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
            activeView === 'studio'
              ? 'border-[#d4ff00] text-[#f4f4f6]'
              : 'border-transparent text-[#9898a6] hover:text-[#f4f4f6]'
          }`}
        >
          Studio
        </button>
        <button
          type="button"
          onClick={() => onChangeView('library')}
          className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
            activeView === 'library'
              ? 'border-[#d4ff00] text-[#f4f4f6]'
              : 'border-transparent text-[#9898a6] hover:text-[#f4f4f6]'
          }`}
        >
          Sound Library
        </button>
      </nav>

      {/* Zone 3: Single primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenExport}
          className="px-4 py-2 text-xs font-semibold text-[#070709] bg-[#d4ff00] hover:bg-[#c2eb00] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f4f4f6] focus-visible:outline-offset-2"
        >
          Export Edit
        </button>
      </div>
    </header>
  );
}
