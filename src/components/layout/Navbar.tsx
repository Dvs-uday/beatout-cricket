import React from 'react';
import { 
  Shield, 
  ShieldAlert, 
  Wifi, 
  WifiOff, 
  RefreshCw, 
  Radio, 
  SunMedium, 
  Lock, 
  Unlock 
} from 'lucide-react';
import { useAdminStore } from '../../store/useAdminStore';
import { useMatchStore } from '../../store/useMatchStore';

interface NavbarProps {
  onOpenPinModal: (callback?: () => void) => void;
  isWakeLocked?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenPinModal, isWakeLocked }) => {
  const { isAdmin, logout } = useAdminStore();
  const { currentMatch, currentInnings, syncStatus, pendingQueueCount } = useMatchStore();

  const isLive = currentMatch?.status === 'live';

  return (
    <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 px-3 xs:px-4 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 flex items-center justify-between select-none">
      {/* Brand & Live status */}
      <div className="flex items-center gap-2 xs:gap-2.5 min-w-0 pr-2">
        <div className="w-8 h-8 xs:w-9 xs:h-9 rounded-xl bg-gradient-to-br from-cricket-500 to-cricket-700 flex items-center justify-center shadow-lg shadow-cricket-900/40 text-white font-black text-base xs:text-lg shrink-0">
          🏏
        </div>
        <div className="truncate">
          <div className="flex items-center gap-1.5">
            <span className="font-extrabold tracking-tight text-white text-sm xs:text-base">BeatOut</span>
            {isLive && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] xs:text-[10px] font-bold bg-red-500/20 text-red-400 border border-red-500/30 animate-pulse">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                LIVE
              </span>
            )}
            {isWakeLocked && (
              <span 
                className="w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_8px_#f59e0b] shrink-0" 
                title="Screen Wake Lock is active"
              />
            )}
          </div>
          <p className="text-[10px] xs:text-[11px] text-slate-400 leading-none truncate">
            {currentMatch?.title || 'Casual Cricket Scorer'}
          </p>
        </div>
      </div>

      {/* Status Indicators & Scorer Auth Toggle */}
      <div className="flex items-center gap-2">
        {/* Sync Status Indicator */}
        <div 
          className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs bg-slate-800/80 border border-slate-700/60"
          title={`Status: ${syncStatus} (${pendingQueueCount} pending)`}
        >
          {syncStatus === 'synced' && (
            <>
              <Wifi className="w-3.5 h-3.5 text-cricket-400" />
              <span className="text-[11px] text-slate-300 hidden sm:inline">Online</span>
            </>
          )}
          {syncStatus === 'syncing' && (
            <>
              <RefreshCw className="w-3.5 h-3.5 text-amber-400 animate-spin" />
              <span className="text-[11px] text-amber-300 font-mono">
                {pendingQueueCount > 0 ? `${pendingQueueCount}` : 'Sync'}
              </span>
            </>
          )}
          {syncStatus === 'offline' && (
            <>
              <WifiOff className="w-3.5 h-3.5 text-red-400" />
              <span className="text-[11px] text-red-300">Offline</span>
            </>
          )}
          {syncStatus === 'error' && (
            <>
              <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
              <span className="text-[11px] text-amber-400">Retry</span>
            </>
          )}
        </div>

        {/* Admin Lock / Unlock button */}
        {isAdmin ? (
          <button
            onClick={logout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cricket-600/20 text-cricket-400 border border-cricket-500/30 hover:bg-cricket-600/30 text-xs font-semibold active:scale-95 transition-all"
            title="Admin signed in. Tap to sign out."
          >
            <Unlock className="w-3.5 h-3.5 text-cricket-400" />
            <span>Admin</span>
          </button>
        ) : (
          <button
            onClick={() => onOpenPinModal()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 text-xs font-medium active:scale-95 transition-all"
            title="Tap to sign in as admin."
          >
            <Lock className="w-3.5 h-3.5 text-slate-400" />
            <span className="hidden xs:inline">Admin Login</span>
          </button>
        )}
      </div>
    </header>
  );
};
