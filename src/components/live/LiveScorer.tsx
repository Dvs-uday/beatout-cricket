import React, { useState, useMemo } from 'react';
import { 
  Play, 
  Pause, 
  Square, 
  RotateCcw, 
  FastForward, 
  CheckCircle, 
  AlertCircle, 
  Flag, 
  UserCheck, 
  PlusCircle, 
  Sparkles,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  ShieldAlert,
  Users,
  Trophy
} from 'lucide-react';
import { useMatchStore } from '../../store/useMatchStore';
import { useTimer } from '../../hooks/useTimer';
import { useWakeLock } from '../../hooks/useWakeLock';
import { useToast } from '../layout/ToastContainer';
import { OutModal } from './OutModal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { DismissalType } from '../../types';
import { formatDate, formatSurvivalTime } from '../../lib/formatters';

interface LiveScorerProps {
  onOpenRoundSummary: () => void;
  onOpenMatchSummary: () => void;
  onOpenMidMatchSquad: () => void;
  onStartNewMatch?: () => void;
}

export const LiveScorer: React.FC<LiveScorerProps> = ({
  onOpenRoundSummary,
  onOpenMatchSummary,
  onOpenMidMatchSquad,
  onStartNewMatch,
}) => {
  const {
    currentMatch,
    rounds,
    currentRound,
    matchPlayers,
    currentInnings,
    roundInnings,
    matchInnings,
    startInnings,
    pauseInnings,
    resumeInnings,
    recordOut,
    skipBatsman,
    swapBattingOrder,
    undoLastAction,
    endRound,
    startNextRound,
    endMatch,
  } = useMatchStore();

  const { showToast } = useToast();

  // Screen Wake Lock active while on live scoring screen
  const { isLocked: isWakeLocked } = useWakeLock(true);

  // Modals state
  const [isOutModalOpen, setIsOutModalOpen] = useState(false);
  const [confirmUndoOpen, setConfirmUndoOpen] = useState(false);
  const [confirmEndRoundOpen, setConfirmEndRoundOpen] = useState(false);
  const [confirmEndMatchOpen, setConfirmEndMatchOpen] = useState(false);
  const [confirmSkipOpen, setConfirmSkipOpen] = useState(false);
  const [swapModalOpen, setSwapModalOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  // Present players sorted by batting order
  const presentPlayers = useMemo(() => {
    return matchPlayers.filter(p => p.is_present);
  }, [matchPlayers]);

  // Players who have already batted in this round
  const battedPlayerIds = useMemo(() => {
    return new Set(
      roundInnings
        .filter(inn => inn.ended_at !== null)
        .map(inn => inn.batsman_id)
    );
  }, [roundInnings]);

  // Next batsman in batting order who hasn't batted in this round and is not currently batting
  const nextBatsman = useMemo(() => {
    if (currentInnings) {
      // Find the one after current
      const nextRemaining = presentPlayers.find(
        p => p.player_id !== currentInnings.batsman_id && !battedPlayerIds.has(p.player_id)
      );
      return nextRemaining || null;
    }
    // No one batting right now: find first present player who hasn't batted yet
    return presentPlayers.find(p => !battedPlayerIds.has(p.player_id)) || null;
  }, [presentPlayers, battedPlayerIds, currentInnings]);

  // Waiting batsmen (present players who haven't batted yet and are not currently batting)
  const waitingBatsmen = useMemo(() => {
    return presentPlayers.filter(
      p => (!currentInnings || p.player_id !== currentInnings.batsman_id) && !battedPlayerIds.has(p.player_id)
    );
  }, [presentPlayers, currentInnings, battedPlayerIds]);

  // Is this round complete? (All present players have batted and no active innings)
  const isRoundFinished = useMemo(() => {
    if (currentInnings) return false;
    return presentPlayers.length > 0 && presentPlayers.every(p => battedPlayerIds.has(p.player_id));
  }, [presentPlayers, battedPlayerIds, currentInnings]);

  // Bowler line/queue: all present players except the current batsman
  const bowlerQueue = useMemo(() => {
    if (!currentInnings) return presentPlayers;
    return presentPlayers.filter(p => p.player_id !== currentInnings.batsman_id);
  }, [presentPlayers, currentInnings]);

  // Live timer hook derived from server started_at
  const timer = useTimer({
    startedAt: currentInnings?.started_at,
    pausedAt: currentInnings?.paused_at,
    pausedTotalSeconds: currentInnings?.paused_total_seconds || 0,
    endedAt: currentInnings?.ended_at,
    durationSeconds: currentInnings?.duration_seconds,
    isRunning: Boolean(currentInnings && !currentInnings.ended_at),
  });

  // Action handlers
  const handleSwapOrder = async (playerId1: string, playerId2: string) => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      const ok = await swapBattingOrder(playerId1, playerId2);
      if (ok) {
        showToast('Batting order position swapped!', 'success');
        setSwapModalOpen(false);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleStartInnings = async (batsmanId: string) => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      const ok = await startInnings(batsmanId);
      if (ok) {
        showToast('Timer started! Batsman is at the crease.', 'success');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePauseResume = async () => {
    if (!currentInnings || isProcessing) return;
    setIsProcessing(true);
    try {
      if (currentInnings.paused_at) {
        await resumeInnings();
        showToast('Resumed timer', 'info');
      } else {
        await pauseInnings();
        showToast('Paused timer (ball hunting / break)', 'warning');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmOut = async (bowlerId: string, outType: DismissalType) => {
    const ok = await recordOut(bowlerId, outType);
    if (ok) {
      showToast(`WICKET! Dismissed ${outType.toUpperCase()}`, 'error');
    }
  };

  const handleUndo = async () => {
    setConfirmUndoOpen(false);
    setIsProcessing(true);
    try {
      const ok = await undoLastAction();
      if (ok) {
        showToast('Reverted last action', 'info');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSkip = async (moveToEnd: boolean) => {
    setConfirmSkipOpen(false);
    if (!nextBatsman) return;
    setIsProcessing(true);
    try {
      await skipBatsman(nextBatsman.player_id, moveToEnd);
      showToast(
        moveToEnd ? `${nextBatsman.player_name} moved to end of order` : `${nextBatsman.player_name} marked absent`,
        'info'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleEndRoundManual = async () => {
    setConfirmEndRoundOpen(false);
    setIsProcessing(true);
    try {
      await endRound();
      showToast('Round ended! Active batsman marked NOT OUT.', 'success');
      onOpenRoundSummary();
    } finally {
      setIsProcessing(false);
    }
  };

  const handleStartNextRound = async () => {
    setIsProcessing(true);
    try {
      await startNextRound();
      showToast('New round started! Batting order reset.', 'success');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleEndMatch = async () => {
    setConfirmEndMatchOpen(false);
    setIsProcessing(true);
    try {
      await endMatch();
      showToast('Match completed!', 'success');
      onOpenMatchSummary();
    } finally {
      setIsProcessing(false);
    }
  };

  if (!currentMatch) {
    return (
      <div className="p-6 text-center text-slate-400">
        No active match found.
      </div>
    );
  }

  // MATCH CONCLUDED VIEW FOR SCORER / ADMIN
  if (currentMatch.status === 'completed') {
    return (
      <div className="max-w-md mx-auto px-3 xs:px-4 pt-3.5 xs:pt-4 space-y-4 pb-content-nav select-none">
        {/* MATCH CONCLUDED HERO CARD */}
        <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-cricket-950/60 border-2 border-cricket-500/80 rounded-3xl p-6 text-center shadow-2xl animate-in zoom-in-95 duration-200">
          <div className="w-16 h-16 mx-auto rounded-3xl bg-cricket-500/20 border-2 border-cricket-400/40 flex items-center justify-center text-3xl mb-3 shadow-xl">
            🏆
          </div>
          <span className="inline-block px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-cricket-500/20 text-cricket-400 border border-cricket-500/30 mb-2">
            Match Concluded
          </span>
          <h2 className="text-2xl font-black text-white tracking-tight">
            {currentMatch.title || 'Casual Cricket Match'}
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            Completed on {formatDate(currentMatch.match_date)} • {rounds.length} {rounds.length === 1 ? 'Round' : 'Rounds'} played
          </p>

          <div className="grid grid-cols-2 gap-3 mt-6">
            <button
              onClick={onOpenMatchSummary}
              className="min-h-[50px] rounded-2xl bg-cricket-600 hover:bg-cricket-500 text-white font-black text-xs shadow-lg shadow-cricket-900/50 active:scale-95 transition-all flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>Full Summary</span>
            </button>
            <button
              onClick={onStartNewMatch}
              className="min-h-[50px] rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs border border-slate-700 active:scale-95 transition-all flex items-center justify-center gap-2"
            >
              <PlusCircle className="w-4 h-4 text-cricket-400" />
              <span>Start New Match</span>
            </button>
          </div>
        </div>

        {/* QUICK STATS & HIGHLIGHTS */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Match Overview
            </span>
            <span className="text-xs text-cricket-400 font-bold font-mono">
              {matchInnings.length} Dismissals
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-slate-800/60 rounded-xl p-2.5 border border-slate-700/40">
              <div className="text-[10px] text-slate-400 uppercase font-semibold">Rounds</div>
              <div className="text-base font-black text-white font-mono mt-0.5">{rounds.length}</div>
            </div>
            <div className="bg-slate-800/60 rounded-xl p-2.5 border border-slate-700/40">
              <div className="text-[10px] text-slate-400 uppercase font-semibold">Players</div>
              <div className="text-base font-black text-cricket-400 font-mono mt-0.5">{presentPlayers.length}</div>
            </div>
            <div className="bg-slate-800/60 rounded-xl p-2.5 border border-slate-700/40">
              <div className="text-[10px] text-slate-400 uppercase font-semibold">Wickets</div>
              <div className="text-base font-black text-red-400 font-mono mt-0.5">{matchInnings.length}</div>
            </div>
          </div>
        </div>

        {/* RECENT OUTS SUMMARY */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Dismissals Log
            </span>
            <button
              onClick={onOpenMatchSummary}
              className="text-xs text-cricket-400 hover:underline font-bold"
            >
              See All
            </button>
          </div>
          <div className="space-y-1.5">
            {matchInnings.slice(-5).reverse().map(inn => (
              <div key={inn.id} className="flex items-center justify-between p-2 rounded-xl bg-slate-800/40 text-xs">
                <span className="font-semibold text-slate-200 truncate">{inn.batsman_name}</span>
                <span className="font-mono text-cricket-400 font-bold">
                  {inn.duration_seconds !== null ? formatSurvivalTime(inn.duration_seconds) : 'Done'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-3 xs:px-4 pt-2.5 xs:pt-3 space-y-3 pb-content-nav select-none">
      {/* Top Banner: Round Info & Quick Actions */}
      <div className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-2xl px-4 py-2.5">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Round</span>
            <span className="text-lg font-black text-cricket-400 font-mono">
              #{currentRound?.round_number || 1}
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            {roundInnings.filter(i => i.ended_at !== null).length} of {presentPlayers.length} batted
          </p>
        </div>

        <div className="flex items-center gap-1.5 xs:gap-2">
          {/* Quick Finish Match Header Action */}
          <button
            onClick={() => setConfirmEndMatchOpen(true)}
            disabled={isProcessing}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-red-950/70 hover:bg-red-900/80 text-red-300 border border-red-800/60 text-xs font-semibold active:scale-95 transition-all"
            title="Finish & finalize match"
          >
            <Flag className="w-3.5 h-3.5 text-red-400" />
            <span className="hidden xs:inline">Finish</span>
          </button>

          {/* Mid-Match Squad edit */}
          <button
            onClick={onOpenMidMatchSquad}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700/60 active:scale-95 transition-all"
            title="Manage squad (add late player, toggle absent)"
          >
            <Users className="w-4 h-4" />
          </button>

          {/* Undo Action */}
          <button
            onClick={() => setConfirmUndoOpen(true)}
            disabled={isProcessing}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold active:scale-95 transition-all"
            title="Undo last action"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Undo</span>
          </button>
        </div>
      </div>

      {/* ROUND COMPLETED CELEBRATION CARD */}
      {isRoundFinished && (
        <div className="bg-gradient-to-br from-cricket-950 via-slate-900 to-slate-900 border-2 border-cricket-500 rounded-3xl p-5 text-center shadow-2xl animate-in zoom-in-95 duration-200">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-cricket-500/20 border border-cricket-400/40 flex items-center justify-center text-3xl mb-3 shadow-lg">
            🏆
          </div>
          <h3 className="text-xl font-black text-white">Round {currentRound?.round_number} Complete!</h3>
          <p className="text-xs text-slate-300 mt-1 max-w-xs mx-auto">
            All {presentPlayers.length} players have batted in this round.
          </p>

          <div className="grid grid-cols-2 gap-3 mt-5">
            <button
              onClick={onOpenRoundSummary}
              className="min-h-[48px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs border border-slate-700 active:scale-95 transition-all"
            >
              View Summary
            </button>
            <button
              onClick={handleStartNextRound}
              disabled={isProcessing}
              className="min-h-[48px] rounded-xl bg-cricket-600 hover:bg-cricket-500 text-white font-black text-xs shadow-lg shadow-cricket-900/40 active:scale-95 transition-all flex items-center justify-center gap-1.5"
            >
              <FastForward className="w-4 h-4" />
              <span>Start Round {(currentRound?.round_number || 1) + 1}</span>
            </button>
          </div>

          <div className="mt-3">
            <button
              onClick={() => setConfirmEndMatchOpen(true)}
              className="text-xs text-slate-400 hover:text-red-400 underline font-medium"
            >
              End entire match now
            </button>
          </div>
        </div>
      )}

      {/* ACTIVE BATSMAN HERO CARD */}
      {currentInnings ? (
        <div className="bg-slate-900 border-2 border-cricket-500/60 rounded-3xl p-5 shadow-2xl relative overflow-hidden">
          {/* Subtle background glow */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-cricket-500/10 rounded-full blur-2xl pointer-events-none" />

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-cricket-400 animate-ping"></span>
              <span className="text-xs font-bold text-cricket-400 tracking-wider uppercase">Currently Batting</span>
            </div>
            {currentInnings.paused_at && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse">
                PAUSED
              </span>
            )}
          </div>

          {/* Batsman Name */}
          <h2 className="text-2xl font-black text-white tracking-tight mt-1 truncate">
            {currentInnings.batsman_name || 'Batsman'}
          </h2>

          {/* BIG RUNNING TIMER (Outdoor High-Contrast) */}
          <div className="my-3 xs:my-4 py-3 xs:py-4 px-2 xs:px-3 bg-slate-950 rounded-2xl border border-slate-800 text-center shadow-inner">
            <div className={`font-mono text-4xl xs:text-5xl sm:text-6xl font-black tracking-tight ${
              currentInnings.paused_at ? 'text-amber-400 opacity-80' : 'text-white'
            }`}>
              {timer.formatted}
            </div>
            <p className="text-[10px] xs:text-[11px] text-slate-400 font-medium mt-1">
              {currentInnings.paused_at ? 'Time paused (hunting ball / break)' : 'Crease Survival Time'}
            </p>
          </div>

          {/* PRIMARY SCORING ACTION BUTTONS (Large Touch Targets >= 54px) */}
          <div className="grid grid-cols-2 gap-3 mt-4">
            {/* PAUSE / RESUME */}
            <button
              type="button"
              onClick={handlePauseResume}
              disabled={isProcessing}
              className={`min-h-[56px] rounded-2xl font-extrabold text-sm tracking-wide transition-all active:scale-95 flex items-center justify-center gap-2 border-2 ${
                currentInnings.paused_at
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 hover:bg-amber-500/30'
                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
              }`}
            >
              {currentInnings.paused_at ? (
                <>
                  <Play className="w-5 h-5 text-amber-400 fill-amber-400" />
                  <span>RESUME</span>
                </>
              ) : (
                <>
                  <Pause className="w-5 h-5 text-slate-300" />
                  <span>PAUSE</span>
                </>
              )}
            </button>

            {/* OUT BUTTON (Opens Bottom Sheet) */}
            <button
              type="button"
              onClick={() => setIsOutModalOpen(true)}
              disabled={isProcessing}
              className="min-h-[56px] rounded-2xl bg-red-600 hover:bg-red-500 text-white font-black text-base tracking-wider uppercase transition-all active:scale-95 shadow-xl shadow-red-950/60 border-2 border-red-500 flex items-center justify-center gap-2"
            >
              <Square className="w-5 h-5 fill-white" />
              <span>OUT!</span>
            </button>
          </div>
        </div>
      ) : !isRoundFinished && nextBatsman ? (
        /* READY FOR NEXT BATSMAN */
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 text-center shadow-xl">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
            Next Batsman In Line
          </div>
          <h2 className="text-2xl font-black text-white truncate">
            {nextBatsman.player_name}
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Batting order #{nextBatsman.batting_order}
          </p>

          <div className="grid grid-cols-4 gap-2 mt-5">
            {/* SWAP Batsman Position Button */}
            <button
              type="button"
              onClick={() => setSwapModalOpen(true)}
              disabled={isProcessing || waitingBatsmen.length < 2}
              className="min-h-[54px] rounded-2xl bg-slate-800 hover:bg-slate-700 text-cricket-400 text-xs font-bold border border-slate-700 active:scale-95 transition-all flex flex-col items-center justify-center gap-0.5"
              title="Swap position with another waiting batsman"
            >
              <ArrowUpDown className="w-4 h-4" />
              <span>Swap</span>
            </button>

            {/* SKIP Batsman */}
            <button
              type="button"
              onClick={() => setConfirmSkipOpen(true)}
              disabled={isProcessing}
              className="min-h-[54px] rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold border border-slate-700 active:scale-95 transition-all flex flex-col items-center justify-center gap-0.5"
            >
              <span>Skip</span>
            </button>

            {/* START BATSMAN BUTTON */}
            <button
              type="button"
              onClick={() => handleStartInnings(nextBatsman.player_id)}
              disabled={isProcessing}
              className="col-span-2 min-h-[54px] rounded-2xl bg-cricket-600 hover:bg-cricket-500 text-white font-black text-sm tracking-wide uppercase transition-all active:scale-95 shadow-xl shadow-cricket-900/40 flex items-center justify-center gap-2"
            >
              <Play className="w-5 h-5 fill-white" />
              <span>START (IN)</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* ROTATING BOWLER LINE / QUEUE */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Bowler Rotation Line ({bowlerQueue.length})
          </span>
          <span className="text-[11px] text-slate-400">Rotating delivery list</span>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          {bowlerQueue.map((bowler, idx) => (
            <div
              key={bowler.player_id}
              className="shrink-0 px-3 py-1.5 rounded-xl bg-slate-800/80 border border-slate-700/60 text-xs text-slate-200 flex items-center gap-1.5"
            >
              <span className="text-[10px] text-slate-400 font-mono font-bold">#{idx + 1}</span>
              <span className="font-semibold">{bowler.player_name}</span>
            </div>
          ))}
        </div>
      </div>

      {/* BATTING ORDER & ROUND PROGRESS */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Round {currentRound?.round_number} Batting Order
          </span>
          <button
            onClick={() => setConfirmEndRoundOpen(true)}
            className="text-[11px] text-red-400 hover:underline font-bold"
          >
            End Round Now
          </button>
        </div>

        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
          {presentPlayers.map(p => {
            const innings = roundInnings.find(i => i.batsman_id === p.player_id);
            const isCurrentlyBatting = currentInnings?.batsman_id === p.player_id;
            const hasBatted = Boolean(innings && innings.ended_at !== null);

            return (
              <div
                key={p.player_id}
                className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all ${
                  isCurrentlyBatting
                    ? 'bg-cricket-950/80 border border-cricket-500/50 text-white font-bold'
                    : hasBatted
                    ? 'bg-slate-950/40 text-slate-400 border border-transparent'
                    : 'bg-slate-800/40 text-slate-200 border border-slate-700/40'
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <span className="text-[10px] text-slate-400 font-mono w-4">
                    #{p.batting_order}
                  </span>
                  <span className="truncate">{p.player_name}</span>
                  {isCurrentlyBatting && (
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-cricket-500 text-slate-950">
                      BAT
                    </span>
                  )}
                </div>

                <div className="font-mono text-xs shrink-0">
                  {hasBatted ? (
                    <div className="text-right">
                      <span className="text-cricket-400 font-bold">
                        {innings?.duration_seconds !== null && innings?.duration_seconds !== undefined
                          ? `${Math.floor(innings.duration_seconds / 60)}m ${innings.duration_seconds % 60}s`
                          : 'Done'}
                      </span>
                      {innings?.out_type && (
                        <span className="text-[10px] text-slate-400 ml-1.5">
                          ({innings.out_type} by {innings.bowler_name})
                        </span>
                      )}
                      {innings?.is_not_out && (
                        <span className="text-[10px] text-amber-400 ml-1.5 font-bold">
                          (not out)
                        </span>
                      )}
                    </div>
                  ) : isCurrentlyBatting ? (
                    <span className="text-cricket-400 font-bold animate-pulse">
                      {timer.formatted}
                    </span>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-400 mr-1">Waiting</span>
                      {(() => {
                        const waitIdx = waitingBatsmen.findIndex(w => w.player_id === p.player_id);
                        return (
                          <div className="flex items-center gap-0.5">
                            <button
                              onClick={() => {
                                if (waitIdx > 0) {
                                  handleSwapOrder(p.player_id, waitingBatsmen[waitIdx - 1].player_id);
                                }
                              }}
                              disabled={waitIdx <= 0 || isProcessing}
                              className="p-1 text-slate-400 hover:text-white disabled:opacity-20 active:scale-90 rounded hover:bg-slate-700"
                              title="Move up in batting order"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                if (waitIdx >= 0 && waitIdx < waitingBatsmen.length - 1) {
                                  handleSwapOrder(p.player_id, waitingBatsmen[waitIdx + 1].player_id);
                                }
                              }}
                              disabled={waitIdx < 0 || waitIdx >= waitingBatsmen.length - 1 || isProcessing}
                              className="p-1 text-slate-400 hover:text-white disabled:opacity-20 active:scale-90 rounded hover:bg-slate-700"
                              title="Move down in batting order"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* MATCH & ROUND CONTROLS (ELEVATED TO PREVENT BOTTOM NAV HOVER OVERLAP) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 mt-4 mb-2 shadow-lg">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Match Controls
          </span>
          <span className="text-[11px] text-slate-400">Scorer Actions</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onOpenRoundSummary}
            className="min-h-[46px] rounded-xl bg-slate-800 hover:bg-slate-700 text-cricket-300 font-bold text-xs border border-slate-700 active:scale-95 transition-all flex items-center justify-center gap-1.5"
          >
            <Trophy className="w-4 h-4 text-amber-400" />
            <span>Round Rankings</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmEndRoundOpen(true)}
            disabled={isProcessing}
            className="min-h-[46px] rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-xs border border-slate-700 active:scale-95 transition-all flex items-center justify-center gap-1.5"
          >
            <span>End Round Early</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setConfirmEndMatchOpen(true)}
          disabled={isProcessing}
          className="w-full min-h-[48px] rounded-xl bg-red-950/80 hover:bg-red-900 text-red-200 border border-red-800/80 font-bold text-xs shadow-md active:scale-95 transition-all flex items-center justify-center gap-2"
        >
          <Flag className="w-4 h-4 text-red-400" />
          <span>Finish & Complete Match</span>
        </button>
      </div>

      {/* OUT MODAL BOTTOM SHEET */}
      {currentInnings && (
        <OutModal
          isOpen={isOutModalOpen}
          onClose={() => setIsOutModalOpen(false)}
          currentBatsmanId={currentInnings.batsman_id}
          currentBatsmanName={currentInnings.batsman_name || 'Batsman'}
          availableBowlers={matchPlayers}
          onConfirmOut={handleConfirmOut}
        />
      )}

      {/* CONFIRM DIALOGS */}
      <ConfirmDialog
        isOpen={confirmUndoOpen}
        title="Undo Last Action"
        message="Are you sure you want to revert the last action? This will restore the previous batsman or timer state."
        confirmLabel="Undo Action"
        onConfirm={handleUndo}
        onCancel={() => setConfirmUndoOpen(false)}
      />

      <ConfirmDialog
        isOpen={confirmSkipOpen}
        title="Skip Next Batsman"
        message={`What would you like to do with ${nextBatsman?.player_name}? You can move them to the end of the batting order or mark them absent.`}
        confirmLabel="Move to End"
        cancelLabel="Keep in Place"
        onConfirm={() => handleSkip(true)}
        onCancel={() => setConfirmSkipOpen(false)}
      />

      <ConfirmDialog
        isOpen={confirmEndRoundOpen}
        title="End Current Round"
        message="Are you sure you want to end this round? If a player is currently batting, their innings will be closed as NOT OUT."
        confirmLabel="End Round"
        isDestructive={true}
        onConfirm={handleEndRoundManual}
        onCancel={() => setConfirmEndRoundOpen(false)}
      />

      <ConfirmDialog
        isOpen={confirmEndMatchOpen}
        title="Finish Cricket Match"
        message="Are you sure you want to finalize and end the entire match? All rounds and final stats will be calculated."
        confirmLabel="Finish Match"
        isDestructive={true}
        onConfirm={handleEndMatch}
        onCancel={() => setConfirmEndMatchOpen(false)}
      />

      {/* SWAP NEXT BATSMAN MODAL */}
      {swapModalOpen && nextBatsman && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div 
            className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-white">Swap Next Batsman</h3>
                <p className="text-[11px] text-slate-400">
                  Swap <b className="text-cricket-400">{nextBatsman.player_name}</b> with:
                </p>
              </div>
              <button
                onClick={() => setSwapModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg"
              >
                ✕
              </button>
            </div>

            <div className="py-3 space-y-1.5 max-h-60 overflow-y-auto">
              {waitingBatsmen
                .filter(w => w.player_id !== nextBatsman.player_id)
                .map(target => (
                  <button
                    key={target.player_id}
                    onClick={() => handleSwapOrder(nextBatsman.player_id, target.player_id)}
                    className="w-full p-2.5 rounded-xl bg-slate-800/80 hover:bg-cricket-600 hover:text-white text-left text-xs font-semibold text-slate-200 transition-all active:scale-98 flex items-center justify-between group"
                  >
                    <span>{target.player_name}</span>
                    <span className="font-mono text-[10px] text-slate-400 group-hover:text-white">
                      Order #{target.batting_order}
                    </span>
                  </button>
                ))}
            </div>

            <button
              onClick={() => setSwapModalOpen(false)}
              className="mt-2 w-full py-2.5 rounded-xl bg-slate-800 text-xs font-bold text-slate-300"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
