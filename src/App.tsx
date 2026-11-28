import React, { useState, useEffect } from 'react';
import { Navbar } from './components/layout/Navbar';
import { BottomNav, NavTab } from './components/layout/BottomNav';
import { PWAInstallPrompt } from './components/layout/PWAInstallPrompt';
import { ToastProvider } from './components/layout/ToastContainer';
import { AdminPinModal } from './components/common/AdminPinModal';
import { LiveScorer } from './components/live/LiveScorer';
import { PublicLiveScoreboard } from './components/live/PublicLiveScoreboard';
import { LeaderboardView } from './components/leaderboard/LeaderboardView';
import { MatchHistoryView } from './components/history/MatchHistoryView';
import { PlayersManager } from './components/players/PlayersManager';
import { AdminSettingsView } from './components/admin/AdminSettingsView';
import { MatchSetupWizard } from './components/match-setup/MatchSetupWizard';
import { MidMatchSquadManager } from './components/match-setup/MidMatchSquadManager';
import { RoundSummaryModal } from './components/summary/RoundSummaryModal';
import { MatchSummaryView } from './components/summary/MatchSummaryView';
import { useMatchStore } from './store/useMatchStore';
import { useAdminStore } from './store/useAdminStore';
import { useWakeLock } from './hooks/useWakeLock';

export const AppContent: React.FC = () => {
  const { currentMatch, fetchPlayers, fetchActiveMatch, initRealtime } = useMatchStore();
  const { isAdmin } = useAdminStore();

  const [activeTab, setActiveTab] = useState<NavTab>('live');
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [isRoundSummaryOpen, setIsRoundSummaryOpen] = useState(false);
  const [isMatchSummaryOpen, setIsMatchSummaryOpen] = useState(false);
  const [isMidMatchSquadOpen, setIsMidMatchSquadOpen] = useState(false);
  const [isSetupWizardOpen, setIsSetupWizardOpen] = useState(false);

  // Keep screen awake during live scoring if admin on live tab
  const { isLocked: isWakeLocked } = useWakeLock(activeTab === 'live' && isAdmin);

  // Initialize data and realtime subscription
  useEffect(() => {
    fetchPlayers();
    fetchActiveMatch();
    const unsub = initRealtime();
    return () => unsub();
  }, [fetchPlayers, fetchActiveMatch, initRealtime]);

  const isMatchLive = currentMatch?.status === 'live';

  return (
    <div className="min-h-[100dvh] bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-cricket-500 selection:text-white">
      {/* Top Navbar */}
      <Navbar
        onOpenPinModal={() => setIsPinModalOpen(true)}
        isWakeLocked={isWakeLocked}
      />

      {/* PWA Install Banner (Android & iOS) */}
      <PWAInstallPrompt />

      {/* Main Screen Content */}
      <main className="flex-1 w-full max-w-lg mx-auto">
        {/* Full Match Summary View Overlay if open */}
        {isMatchSummaryOpen ? (
          <MatchSummaryView onBack={() => setIsMatchSummaryOpen(false)} />
        ) : isSetupWizardOpen ? (
          <MatchSetupWizard
            onMatchStarted={() => {
              setIsSetupWizardOpen(false);
              setActiveTab('live');
            }}
            onOpenPinModal={() => setIsPinModalOpen(true)}
          />
        ) : (
          <>
            {/* Live Scoring Tab */}
            {activeTab === 'live' && (
              isAdmin && currentMatch ? (
                <LiveScorer
                  onOpenRoundSummary={() => setIsRoundSummaryOpen(true)}
                  onOpenMatchSummary={() => setIsMatchSummaryOpen(true)}
                  onOpenMidMatchSquad={() => setIsMidMatchSquadOpen(true)}
                  onStartNewMatch={() => setIsSetupWizardOpen(true)}
                />
              ) : (
                <PublicLiveScoreboard
                  onOpenRoundSummary={() => setIsRoundSummaryOpen(true)}
                  onOpenMatchSummary={() => setIsMatchSummaryOpen(true)}
                  onStartNewMatch={() => setIsSetupWizardOpen(true)}
                  onOpenPinModal={() => setIsPinModalOpen(true)}
                />
              )
            )}

            {/* Leaderboard Tab */}
            {activeTab === 'leaderboard' && <LeaderboardView />}

            {/* History Tab */}
            {activeTab === 'history' && (
              <MatchHistoryView
                onSelectMatchSummary={() => setIsMatchSummaryOpen(true)}
                onOpenPinModal={() => setIsPinModalOpen(true)}
              />
            )}

            {/* Players Tab */}
            {activeTab === 'players' && (
              <PlayersManager onOpenPinModal={() => setIsPinModalOpen(true)} />
            )}

            {/* Admin / Setup Tab */}
            {activeTab === 'admin' && (
              <AdminSettingsView
                onStartNewMatch={() => setIsSetupWizardOpen(true)}
                onOpenPinModal={() => setIsPinModalOpen(true)}
              />
            )}
          </>
        )}
      </main>

      {/* Bottom Thumb Navigation */}
      <BottomNav
        activeTab={activeTab}
        onTabChange={(tab) => {
          setIsMatchSummaryOpen(false);
          setIsSetupWizardOpen(false);
          setActiveTab(tab);
        }}
        isAdmin={isAdmin}
        isMatchLive={isMatchLive}
      />

      {/* Admin PIN Unlock Keypad Modal */}
      <AdminPinModal
        isOpen={isPinModalOpen}
        onClose={() => setIsPinModalOpen(false)}
        onSuccess={() => {
          setActiveTab('live');
        }}
      />

      {/* Round Summary Modal */}
      <RoundSummaryModal
        isOpen={isRoundSummaryOpen}
        onClose={() => setIsRoundSummaryOpen(false)}
      />

      {/* Mid-Match Squad Manager Modal */}
      <MidMatchSquadManager
        isOpen={isMidMatchSquadOpen}
        onClose={() => setIsMidMatchSquadOpen(false)}
      />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ToastProvider>
      <AppContent />
    </ToastProvider>
  );
};

export default App;
