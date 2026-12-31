'use client';

import { ClipboardCheck, History, Route } from 'lucide-react';

export type DriverTripTab = 'stops' | 'active' | 'history';

interface BottomNavProps {
  activeTab: DriverTripTab;
  hasActivePendingStop: boolean;
  onSelectTab: (tab: DriverTripTab) => void;
}

export function BottomNav({
  activeTab,
  hasActivePendingStop,
  onSelectTab,
}: BottomNavProps) {
  const tabs: Array<{
    id: DriverTripTab;
    label: string;
    icon: React.ReactNode;
    dot?: boolean;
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
      label: 'Riwayat',
      icon: <History className="h-5 w-5" />,
    },
  ];

  return (
    <nav
      aria-label="Navigasi utama trip driver"
      className="fixed bottom-0 left-1/2 z-30 grid w-full max-w-[480px] -translate-x-1/2 grid-cols-3 border-t border-slate-200 bg-white/95 pb-safe backdrop-blur-md"
    >
      {tabs.map((tab) => {
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectTab(tab.id)}
            className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-bold transition ${
              active ? 'text-blue-700' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {active && (
              <span className="absolute top-0 h-[3px] w-12 rounded-b-full bg-blue-700" />
            )}
            <div className="relative">
              {tab.icon}
              {tab.dot && (
                <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-blue-600" />
              )}
            </div>
            <span>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
