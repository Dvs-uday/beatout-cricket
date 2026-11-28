import React from 'react';
import { 
  Radio, 
  Trophy, 
  History, 
  Users, 
  Settings 
} from 'lucide-react';

export type NavTab = 'live' | 'leaderboard' | 'history' | 'players' | 'admin';

interface BottomNavProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  isAdmin: boolean;
  isMatchLive: boolean;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onTabChange,
  isAdmin,
  isMatchLive
}) => {
  const tabs = [
    {
      id: 'live' as NavTab,
      label: 'Live',
      icon: Radio,
      badge: isMatchLive,
    },
    {
      id: 'leaderboard' as NavTab,
      label: 'Leaderboard',
      icon: Trophy,
    },
    {
      id: 'history' as NavTab,
      label: 'History',
      icon: History,
    },
    {
      id: 'players' as NavTab,
      label: 'Players',
      icon: Users,
    },
    {
      id: 'admin' as NavTab,
      label: isAdmin ? 'Admin' : 'Setup',
      icon: Settings,
    },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 pb-[max(0.35rem,env(safe-area-inset-bottom))] select-none">
      <div className="max-w-md mx-auto flex items-center justify-around px-1 xs:px-2 pt-1 pb-0.5">
        {tabs.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex-1 min-h-[48px] xs:min-h-[52px] flex flex-col items-center justify-center relative py-1 px-1 rounded-xl transition-all active:scale-95 touch-manipulation ${
                isActive
                  ? 'text-cricket-400 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="relative">
                <Icon className={`w-5 h-5 transition-transform ${isActive ? 'scale-110 text-cricket-400' : ''}`} />
                {tab.badge && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full animate-ping" />
                )}
                {tab.badge && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full" />
                )}
              </div>
              <span className={`text-[10px] xs:text-[11px] mt-0.5 xs:mt-1 tracking-tight truncate max-w-[64px] ${isActive ? 'text-white' : ''}`}>
                {tab.label}
              </span>
              {isActive && (
                <span className="absolute bottom-0.5 w-6 xs:w-8 h-0.5 bg-cricket-400 rounded-full" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
