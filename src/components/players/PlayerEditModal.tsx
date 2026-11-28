import React, { useState, useEffect } from 'react';
import { X, Check, User, ShieldCheck, Zap, Target } from 'lucide-react';
import { Player, BattingHand, BowlingHand, BowlingStyle, PlayerRole } from '../../types';

interface PlayerEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  player: Player | null;
  onSave: (
    playerId: string,
    name: string,
    isActive: boolean,
    battingStyle: BattingHand,
    bowlingHand: BowlingHand,
    bowlingStyle: BowlingStyle,
    playerRole: PlayerRole
  ) => Promise<void>;
  isSubmitting?: boolean;
}

export const PlayerEditModal: React.FC<PlayerEditModalProps> = ({
  isOpen,
  onClose,
  player,
  onSave,
  isSubmitting = false,
}) => {
  const [name, setName] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [battingStyle, setBattingStyle] = useState<BattingHand>('right_hand');
  const [bowlingHand, setBowlingHand] = useState<BowlingHand>('right_arm');
  const [bowlingStyle, setBowlingStyle] = useState<BowlingStyle>('pace');
  const [playerRole, setPlayerRole] = useState<PlayerRole>('all_rounder');

  useEffect(() => {
    if (player) {
      setName(player.name);
      setIsActive(player.is_active);
      setBattingStyle((player.batting_style as BattingHand) || 'right_hand');
      setBowlingHand((player.bowling_hand as BowlingHand) || 'right_arm');
      setBowlingStyle((player.bowling_style as BowlingStyle) || 'pace');
      setPlayerRole((player.player_role as PlayerRole) || 'all_rounder');
    }
  }, [player, isOpen]);

  if (!isOpen || !player) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName || isSubmitting) return;

    await onSave(
      player.id,
      cleanName,
      isActive,
      battingStyle,
      bowlingHand,
      bowlingStyle,
      playerRole
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl flex flex-col max-h-[92vh] overflow-y-auto select-none"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-cricket-600/20 text-cricket-400 border border-cricket-500/30 flex items-center justify-center">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Edit Player Profile</h3>
              <p className="text-[11px] text-slate-400">Configure batting, bowling & role</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg active:scale-90"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          {/* Player Name */}
          <div>
            <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
              Player Name
            </label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Virat Kohli"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cricket-500 font-medium"
              required
            />
          </div>

          {/* Player Role */}
          <div>
            <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
              Player Role
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPlayerRole('batsman')}
                className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all active:scale-95 flex flex-col items-center gap-1 ${
                  playerRole === 'batsman'
                    ? 'bg-blue-600/20 text-blue-300 border-blue-500/60 shadow-sm'
                    : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:bg-slate-800'
                }`}
              >
                <span className="text-sm">🏏</span>
                <span>Batsman</span>
              </button>

              <button
                type="button"
                onClick={() => setPlayerRole('all_rounder')}
                className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all active:scale-95 flex flex-col items-center gap-1 ${
                  playerRole === 'all_rounder'
                    ? 'bg-amber-600/20 text-amber-300 border-amber-500/60 shadow-sm'
                    : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:bg-slate-800'
                }`}
              >
                <span className="text-sm">⚡</span>
                <span>All-Rounder</span>
              </button>

              <button
                type="button"
                onClick={() => setPlayerRole('bowler')}
                className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all active:scale-95 flex flex-col items-center gap-1 ${
                  playerRole === 'bowler'
                    ? 'bg-cricket-600/20 text-cricket-400 border-cricket-500/60 shadow-sm'
                    : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:bg-slate-800'
                }`}
              >
                <span className="text-sm">🎯</span>
                <span>Bowler</span>
              </button>
            </div>
          </div>

          {/* Batting Hand */}
          <div>
            <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
              Batting Hand
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setBattingStyle('right_hand')}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all active:scale-95 flex items-center justify-center gap-2 ${
                  battingStyle === 'right_hand'
                    ? 'bg-cricket-600/20 text-cricket-300 border-cricket-500/60 shadow-sm'
                    : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:bg-slate-800'
                }`}
              >
                <span>✋</span>
                <span>Right-Hand Bat (RHB)</span>
              </button>

              <button
                type="button"
                onClick={() => setBattingStyle('left_hand')}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all active:scale-95 flex items-center justify-center gap-2 ${
                  battingStyle === 'left_hand'
                    ? 'bg-cricket-600/20 text-cricket-300 border-cricket-500/60 shadow-sm'
                    : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:bg-slate-800'
                }`}
              >
                <span>🤚</span>
                <span>Left-Hand Bat (LHB)</span>
              </button>
            </div>
          </div>

          {/* Bowling Hand */}
          <div>
            <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
              Bowling Hand
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setBowlingHand('right_arm')}
                className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all active:scale-95 text-center ${
                  bowlingHand === 'right_arm'
                    ? 'bg-cricket-600/20 text-cricket-300 border-cricket-500/60 shadow-sm'
                    : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:bg-slate-800'
                }`}
              >
                Right-Arm
              </button>

              <button
                type="button"
                onClick={() => setBowlingHand('left_arm')}
                className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all active:scale-95 text-center ${
                  bowlingHand === 'left_arm'
                    ? 'bg-cricket-600/20 text-cricket-300 border-cricket-500/60 shadow-sm'
                    : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:bg-slate-800'
                }`}
              >
                Left-Arm
              </button>

              <button
                type="button"
                onClick={() => setBowlingHand('none')}
                className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all active:scale-95 text-center ${
                  bowlingHand === 'none'
                    ? 'bg-slate-800 text-slate-200 border-slate-700'
                    : 'bg-slate-950/60 text-slate-500 border-slate-800 hover:bg-slate-800'
                }`}
              >
                Doesn't Bowl
              </button>
            </div>
          </div>

          {/* Bowling Style (Pace vs Spin) */}
          {bowlingHand !== 'none' && (
            <div className="animate-in fade-in duration-150">
              <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                Bowling Type
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setBowlingStyle('pace')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all active:scale-95 flex items-center justify-center gap-1.5 ${
                    bowlingStyle === 'pace'
                      ? 'bg-red-600/20 text-red-300 border-red-500/60 shadow-sm'
                      : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5 text-red-400" />
                  <span>Pace / Fast / Medium</span>
                </button>

                <button
                  type="button"
                  onClick={() => setBowlingStyle('spin')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all active:scale-95 flex items-center justify-center gap-1.5 ${
                    bowlingStyle === 'spin'
                      ? 'bg-purple-600/20 text-purple-300 border-purple-500/60 shadow-sm'
                      : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  <Target className="w-3.5 h-3.5 text-purple-400" />
                  <span>Spin / Turn</span>
                </button>
              </div>
            </div>
          )}

          {/* Active Status Toggle */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800">
            <div>
              <span className="text-xs font-bold text-white block">Active in Squad Selection</span>
              <span className="text-[11px] text-slate-400">Available to play in new matches</span>
            </div>
            <button
              type="button"
              onClick={() => setIsActive(!isActive)}
              className={`w-12 h-6 rounded-full transition-colors relative ${
                isActive ? 'bg-cricket-600' : 'bg-slate-800'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white transition-transform absolute top-0.5 ${
                  isActive ? 'translate-x-6.5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="min-h-[46px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold active:scale-95 transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[46px] rounded-xl bg-cricket-600 hover:bg-cricket-500 text-white text-xs font-bold shadow-lg shadow-cricket-900/40 active:scale-95 transition-all flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>{isSubmitting ? 'Saving...' : 'Save Profile'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
