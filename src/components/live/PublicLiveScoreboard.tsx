import React, { useMemo } from 'react';
import { 
  Radio, 
  Clock, 
  Target, 
  Trophy, 
  Share2, 
  Users, 
  RotateCw,
  Sparkles
} from 'lucide-react';
import { useMatchStore } from '../../store/useMatchStore';
import { useAdminStore } from '../../store/useAdminStore';
import { useTimer } from '../../hooks/useTimer';
import { formatSurvivalTime, formatDate } from '../../lib/formatters';
import { useToast } from '../layout/ToastContainer';

interface PublicLiveScoreboardProps {
  onOpenRoundSummary: () => void;
  onOpenMatchSummary: () => void;
  onStartNewMatch?: () => void;
  onOpenPinModal?: (callback?: () => void) => void;
}

export const PublicLiveScoreboard: React.FC<PublicLiveScoreboardProps> = ({
  onOpenRoundSummary,
  onOpenMatchSummary,
  onStartNewMatch,
  onOpenPinModal,
}) => {
  const { currentMatch, currentRound, matchPlayers, currentInnings, roundInnings, matchInnings } = useMatchStore();
  const { isAdmin } = useAdminStore();
  const { showToast } = useToast();

  const isLive = currentMatch?.status === 'live';

  // Live timer for currently active batsman
  const timer = useTimer({
    startedAt: currentInnings?.started_at,
    pausedAt: currentInnings?.paused_at,
    pausedTotalSeconds: currentInnings?.paused_total_seconds || 0,
    endedAt: currentInnings?.ended_at,
    durationSeconds: currentInnings?.duration_seconds,
    isRunning: Boolean(currentInnings && !currentInnings.ended_at),
  });

  // Recent dismissals feed (latest 5 outs across rounds)
  const recentOuts = useMemo(() => {
    return [...matchInnings]
      .filter(i => i.ended_at !== null && i.duration_seconds !== null)
      .reverse()
      .slice(0, 6);
  }, [matchInnings]);

  // Round completed innings sorted by survival time DESC (live round leaderboard)
  const roundRankings = useMemo(() => {
    return [...roundInnings]
      .filter(i => i.duration_seconds !== null && i.duration_seconds !== undefined)
      .sort((a, b) => (b.duration_seconds || 0) - (a.duration_seconds || 0));
  }, [roundInnings]);

  const handleShareLink = () => {
    if (navigator.share) {
      navigator.share({
        title: `${currentMatch?.title || 'BeatOut Casual Cricket'} - Live Scoreboard`,
        url: window.location.href,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href);
      showToast('Live link copied to clipboard!', 'success');
    }
  };

  if (!currentMatch) {
    return (
      <div className="max-w-md mx-auto p-6 text-center text-slate-400 space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-800 flex items-center justify-center text-3xl">
          🏏
        </div>
        <h3 className="text-lg font-bold text-white">No Match Currently In Progress</h3>
        <p className="text-xs text-slate-400 max-w-xs mx-auto">
          When the scorer starts today's match, the live survival timer and real-time scoreboard will automatically appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-3 xs:px-4 pt-2.5 xs:pt-3 space-y-3 pb-content-nav select-none">
      {/* MATCH TITLE & LIVE BADGE */}
      <div className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-2xl p-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              {formatDate(currentMatch.match_date)}
            </span>
            {isLive ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-red-500/20 text-red-400 border border-red-500/30 animate-pulse">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                LIVE NOW
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300">
                MATCH {currentMatch.status.toUpperCase()}
              </span>
            )}
          </div>
          <h1 className="text-lg font-black text-white mt-0.5 truncate">
            {currentMatch.title || 'Casual Cricket Match'}
          </h1>
        </div>

        <button
          onClick={handleShareLink}
          className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 active:scale-95 transition-all"
          title="Share live link"
        >
          <Share2 className="w-4 h-4" />
        </button>
      </div>

      {/* MATCH COMPLETED CARD OR CURRENT BATSMAN LIVE CREASE CARD */}
      {currentMatch.status === 'completed' ? (
        <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-cricket-950/60 border-2 border-cricket-500/80 rounded-3xl p-5 text-center shadow-xl">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-cricket-500/20 border border-cricket-400/40 flex items-center justify-center text-3xl mb-2.5 shadow-md">
            🏆
          </div>
          <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-cricket-500/20 text-cricket-400 border border-cricket-500/30 mb-1.5">
            Match Concluded
          </span>
          <h2 className="text-xl font-black text-white">
            Final Result & Scorecard Ready
          </h2>
          <p className="text-xs text-slate-300 mt-1 max-w-xs mx-auto">
            All rounds are finished. View the champion batsman, top wicket-taker, and complete player survival times.
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 mt-4">
            <button
              onClick={onOpenMatchSummary}
              className="flex-1 min-h-[48px] rounded-xl bg-cricket-600 hover:bg-cricket-500 text-white font-black text-xs shadow-lg shadow-cricket-900/40 active:scale-95 transition-all flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" />
              <span>View Match Summary</span>
            </button>
            {isAdmin && onStartNewMatch ? (
              <button
                onClick={onStartNewMatch}
                className="flex-1 min-h-[48px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs border border-slate-700 active:scale-95 transition-all flex items-center justify-center gap-1.5"
              >
                <span>Start New Match</span>
              </button>
            ) : onOpenPinModal ? (
              <button
                onClick={() => onOpenPinModal?.()}
                className="flex-1 min-h-[48px] rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 active:scale-95 transition-all flex items-center justify-center gap-1.5"
              >
                <span>Admin Login</span>
              </button>
            ) : null}
          </div>
        </div>
      ) : currentInnings ? (
        <div className="bg-slate-900 border-2 border-cricket-500 rounded-3xl p-5 shadow-2xl relative overflow-hidden">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-cricket-400 animate-ping"></span>
              <span className="text-xs font-bold text-cricket-400 tracking-wider uppercase">
                At The Crease • Round {currentRound?.round_number || 1}
              </span>
            </div>
            {currentInnings.paused_at && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                BALL HUNTING / PAUSED
              </span>
            )}
          </div>

          <h2 className="text-2xl sm:text-3xl font-black text-white mt-1 truncate">
            {currentInnings.batsman_name || 'Batsman'}
          </h2>

          {/* RUNNING TIMER */}
          <div className="my-3 xs:my-4 py-3 xs:py-4 px-2 xs:px-3 bg-slate-950 rounded-2xl border border-slate-800 text-center shadow-inner">
            <div className={`font-mono text-4xl xs:text-5xl sm:text-6xl font-black tracking-tight ${
              currentInnings.paused_at ? 'text-amber-400 opacity-80' : 'text-white'
            }`}>
              {timer.formatted}
            </div>
            <p className="text-[10px] xs:text-[11px] text-slate-400 font-medium mt-1">
              Survival Time
            </p>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-400 pt-1 border-t border-slate-800">
            <span>Bowlers rotating continuously</span>
            <span className="text-cricket-400 font-bold">One-Miss-Out Rules</span>
          </div>
        </div>
      ) : (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-center">
          <p className="text-xs text-slate-400">
            {isLive ? 'Between batsmen — next player coming in...' : 'Match paused or finished'}
          </p>
        </div>
      )}

      {/* RECENT OUTS LIVE TICKER / FEED */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 text-red-400" />
            <span>Recent Dismissals</span>
          </span>
          <span className="text-[11px] text-slate-400">Survival</span>
        </div>

        <div className="space-y-2">
          {recentOuts.map(out => (
            <div
              key={out.id}
              className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/40 text-xs"
            >
              <div className="truncate pr-2">
                <span className="font-bold text-white">{out.batsman_name}</span>
                {out.is_not_out ? (
                  <span className="text-amber-400 ml-1.5 font-bold">not out</span>
                ) : (
                  <span className="text-slate-400 ml-1.5">
                    {out.out_type} by <span className="text-slate-200 font-semibold">{out.bowler_name || 'Bowler'}</span>
                  </span>
                )}
              </div>
              <div className="font-mono font-bold text-cricket-400 shrink-0">
                {formatSurvivalTime(out.duration_seconds)}
              </div>
            </div>
          ))}

          {recentOuts.length === 0 && (
            <p className="text-xs text-slate-400 text-center py-2 italic">
              No wickets fallen yet in this match.
            </p>
          )}
        </div>
      </div>

      {/* CURRENT ROUND LEADERBOARD PREVIEW */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span>Round {currentRound?.round_number || 1} Standings</span>
          </span>
          <button
            onClick={onOpenRoundSummary}
            className="text-xs text-cricket-400 hover:underline font-bold"
          >
            Full Summary
          </button>
        </div>

        <div className="space-y-1.5">
          {roundRankings.slice(0, 5).map((inn, idx) => (
            <div
              key={inn.id}
              className="flex items-center justify-between p-2 rounded-xl bg-slate-800/40 text-xs"
            >
              <div className="flex items-center gap-2">
                <span className={`w-5 font-mono text-[11px] font-black ${
                  idx === 0 ? 'text-amber-400' : idx === 1 ? 'text-slate-300' : idx === 2 ? 'text-amber-600' : 'text-slate-400'
                }`}>
                  #{idx + 1}
                </span>
                <span className="font-semibold text-slate-200 truncate">{inn.batsman_name}</span>
              </div>
              <span className="font-mono font-bold text-cricket-400">
                {formatSurvivalTime(inn.duration_seconds)}
              </span>
            </div>
          ))}

          {roundRankings.length === 0 && (
            <p className="text-xs text-slate-400 text-center py-2 italic">
              Waiting for completed innings in this round.
            </p>
          )}
        </div>
      </div>

      {/* ACTION BUTTONS */}
      <div className="grid grid-cols-2 gap-3 pt-1">
        <button
          onClick={onOpenRoundSummary}
          className="min-h-[46px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 active:scale-95 transition-all"
        >
          Round Summary
        </button>
        <button
          onClick={onOpenMatchSummary}
          className="min-h-[46px] rounded-xl bg-cricket-600/20 hover:bg-cricket-600/30 text-cricket-400 text-xs font-bold border border-cricket-500/30 active:scale-95 transition-all"
        >
          Match Summary & Card
        </button>
      </div>
    </div>
  );
};
