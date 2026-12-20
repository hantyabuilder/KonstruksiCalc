import type { AppView } from '../types/rab';

interface TopBarProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  historyCount: number;
  onNewProject: () => void;
}

export function TopBar({
  activeView,
  onChangeView,
  historyCount,
  onNewProject,
}: TopBarProps) {
  const navItems: { id: AppView; label: string }[] = [
    { id: 'studio', label: 'Studio RAB' },
    { id: 'history', label: historyCount > 0 ? `Riwayat (${historyCount})` : 'Riwayat' },
    { id: 'reference', label: 'Referensi SNI' },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onChangeView('studio')}
          className="cursor-pointer whitespace-nowrap shrink-0 text-lg font-bold tracking-tight text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 rounded-sm"
        >
          KonstruksiCalc
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-7">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeView(item.id)}
                className={`cursor-pointer whitespace-nowrap shrink-0 py-1 text-sm font-medium transition-colors border-b-2 ${
                  isActive
                    ? 'border-blue-700 text-blue-800'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onNewProject}
            className="cursor-pointer whitespace-nowrap shrink-0 rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Proyek Baru
          </button>
        </div>
      </div>

      {/* Compact mobile nav row */}
      <div className="flex md:hidden items-center gap-5 border-t border-slate-100 px-4 py-2 overflow-x-auto">
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeView(item.id)}
              className={`cursor-pointer whitespace-nowrap shrink-0 text-xs font-medium py-0.5 border-b-2 ${
                isActive
                  ? 'border-blue-700 text-blue-800'
                  : 'border-transparent text-slate-600'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </header>
  );
}
