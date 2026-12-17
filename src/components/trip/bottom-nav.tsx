'use client';

import { ClipboardCheck, History, Route } from 'lucide-react';

export type DriverTripTab = 'stops' | 'active' | 'history';

interface BottomNavProps {
  activeTab: DriverTripTab;
  hasActivePendingStop: boolean;
  queuedCount: number;
  failedCount: number;
  onSelectTab: (tab: DriverTripTab) => void;
}

export function BottomNav({
  activeTab,
  hasActivePendingStop,
  queuedCount,
  failedCount,
  onSelectTab,
}: BottomNavProps) {
  const totalBadge = queuedCount + failedCount;

  const tabs: Array<{
    id: DriverTripTab;
    label: string;
    icon: React.ReactNode;
    dot?: boolean;
    badgeCount?: number;
    badgeTone?: 'amber' | 'rose';
  }> = [
    {
      id: 'stops',
      label: 'Daftar Drop',
      icon: <Route className="h-5 w-5" />,
    },
    {
      id: 'active',
      label: 'Update & POD',
      icon: <ClipboardCheck className="h-5 w-5" />,
      dot: hasActivePendingStop,
    },
    {
      id: 'history',
      label: 'Riwayat & Sync',
      icon: <History className="h-5 w-5" />,
      badgeCount: totalBadge,
      badgeTone: failedCount > 0 ? 'rose' : 'amber',
    },
  ];

  return (
    <nav
      aria-label="Navigasi utama trip driver"
      className="fixed bottom-0 left-1/2 z-30 grid w-full max-w-[480px] -translate-x-1/2 grid-cols-3 border-t border-slate-200 bg-white/95 pb-safe shadow-[0_-4px_20px_rgba(15,23,42,0.06)] backdrop-blur-md"
    >
      {tabs.map((tab) => {
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectTab(tab.id)}
            className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-bold transition ${
              active
                ? 'text-blue-700'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {active && (
              <span className="absolute top-0 h-[3px] w-12 rounded-b-full bg-blue-700" />
            )}
            <div className="relative">
              {tab.icon}
              {tab.dot && (
                <span className="absolute -right-1.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-blue-600" />
              )}
              {tab.badgeCount && tab.badgeCount > 0 ? (
                <span
                  className={`absolute -right-3 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-extrabold text-white ${
                    tab.badgeTone === 'rose' ? 'bg-rose-600' : 'bg-amber-500'
                  }`}
                >
                  {tab.badgeCount}
                </span>
              ) : null}
            </div>
            <span>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
