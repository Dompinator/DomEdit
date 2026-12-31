import type { WorkspaceView } from '../types/studio';
import { BrandLogo } from './BrandLogo';

interface TopBarProps {
  activeView: WorkspaceView;
  onChangeView: (view: WorkspaceView) => void;
  onOpenExport: () => void;
  isAdmin: boolean;
}

export function TopBar({ activeView, onChangeView, onOpenExport, isAdmin }: TopBarProps) {
  const navItems: { id: WorkspaceView; label: string }[] = [
    { id: 'studio', label: 'Studio' },
    { id: 'library', label: 'Sound Library' },
    { id: 'profile', label: 'Profile' },
    ...(isAdmin ? [{ id: 'accounts' as WorkspaceView, label: 'Accounts' }] : []),
  ];

  return (
    <header className="h-14 w-full shrink-0 border-b border-[#23232b] bg-[#070709] px-5 md:px-6 flex items-center justify-between gap-6 overflow-x-auto">
      {/* Zone 1: Pure text uppercase DOM[icon]DIT brand logo */}
      <button
        type="button"
        onClick={() => onChangeView('studio')}
        className="inline-flex items-center whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00a8ff] focus-visible:outline-offset-4"
      >
        <BrandLogo size="md" />
      </button>

      {/* Zone 2: Clean single-line navigation links */}
      <nav className="flex items-center gap-5 md:gap-6 text-sm font-medium shrink-0">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onChangeView(item.id)}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              activeView === item.id
                ? 'border-[#00a8ff] text-[#f4f4f6]'
                : 'border-transparent text-[#9898a6] hover:text-[#f4f4f6]'
            }`}
          >
            {item.label}
          </button>
        ))}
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
