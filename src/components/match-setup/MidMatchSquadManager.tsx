import React, { useState, useMemo } from 'react';
import { X, UserPlus, UserCheck, UserX, Search, ShieldCheck } from 'lucide-react';
import { useMatchStore } from '../../store/useMatchStore';
import { useToast } from '../layout/ToastContainer';

interface MidMatchSquadManagerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MidMatchSquadManager: React.FC<MidMatchSquadManagerProps> = ({
  isOpen,
  onClose,
}) => {
  const { players, matchPlayers, addLatePlayer, createAndAddMatchPlayer, setPlayerPresence } = useMatchStore();
  const { showToast } = useToast();

  const [newPlayerName, setNewPlayerName] = useState('');
  const [selectedLatePlayerId, setSelectedLatePlayerId] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Present match player ids
  const squadPlayerIds = useMemo(() => {
    return new Set(matchPlayers.map(p => p.player_id));
  }, [matchPlayers]);

  // Available players in community pool who are NOT yet in this match squad
  const availableLatePlayers = useMemo(() => {
    return players.filter(p => p.is_active && !squadPlayerIds.has(p.id));
  }, [players, squadPlayerIds]);

  if (!isOpen) return null;

  const handleCreateAndAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newPlayerName.trim();
    if (!clean || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const ok = await createAndAddMatchPlayer(clean);
      if (ok) {
        showToast(`${clean} created & added to match at end of batting order!`, 'success');
        setNewPlayerName('');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddLate = async () => {
    if (!selectedLatePlayerId || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const ok = await addLatePlayer(selectedLatePlayerId);
      if (ok) {
        const p = players.find(x => x.id === selectedLatePlayerId);
        showToast(`${p?.name} added to match squad at end of order!`, 'success');
        setSelectedLatePlayerId('');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTogglePresence = async (playerId: string, name: string, isPresent: boolean) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await setPlayerPresence(playerId, !isPresent);
      showToast(`${name} marked ${!isPresent ? 'present' : 'absent (will be skipped)'}`, 'info');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 shrink-0">
          <div>
            <h3 className="text-base font-extrabold text-white">Manage Match Squad</h3>
            <p className="text-xs text-slate-400">Add late arrivals & mark absent players</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-xl active:scale-90"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 pr-1 space-y-4 py-3">
          {/* Create Brand-New Player on the Fly */}
          <form onSubmit={handleCreateAndAdd} className="bg-slate-950/80 border border-cricket-500/40 rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-cricket-400 uppercase tracking-wider block">
                Create & Add New Player
              </label>
              <span className="text-[10px] text-slate-400">Someone new arrived</span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Enter new player name..."
                value={newPlayerName}
                onChange={e => setNewPlayerName(e.target.value)}
                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cricket-500"
              />
              <button
                type="submit"
                disabled={!newPlayerName.trim() || isSubmitting}
                className="px-3.5 py-2 bg-cricket-600 hover:bg-cricket-500 disabled:bg-slate-800 text-white rounded-xl text-xs font-bold active:scale-95 transition-all flex items-center gap-1.5 shrink-0"
              >
                <UserPlus className="w-4 h-4" />
                <span>Add to Match</span>
              </button>
            </div>
          </form>

          {/* Add Existing Pool Player Section */}
          {availableLatePlayers.length > 0 && (
            <div className="bg-slate-950/80 border border-cricket-500/30 rounded-2xl p-3.5 space-y-2.5">
              <label className="text-xs font-bold text-cricket-400 uppercase tracking-wider block">
                Add Late Arrival (Joins end of batting order)
              </label>
              <div className="flex gap-2">
                <select
                  value={selectedLatePlayerId}
                  onChange={e => setSelectedLatePlayerId(e.target.value)}
                  className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cricket-500"
                >
                  <option value="">Select player from pool...</option>
                  {availableLatePlayers.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!selectedLatePlayerId || isSubmitting}
                  onClick={handleAddLate}
                  className="px-3.5 py-2 bg-cricket-600 hover:bg-cricket-500 disabled:bg-slate-800 text-white rounded-xl text-xs font-bold active:scale-95 transition-all flex items-center gap-1.5 shrink-0"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          )}

          {/* Current Squad Presence Management */}
          <div>
            <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-2">
              Today's Squad ({matchPlayers.length})
            </label>
            <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
              {matchPlayers.map(player => (
                <div
                  key={player.player_id}
                  className={`p-2.5 rounded-xl border flex items-center justify-between text-xs transition-all ${
                    player.is_present
                      ? 'bg-slate-800/60 border-slate-700/60 text-white'
                      : 'bg-slate-950/40 border-slate-900 text-slate-400 opacity-60'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <span className="font-mono text-slate-400 text-[10px] w-5">
                      #{player.batting_order}
                    </span>
                    <span className="font-semibold truncate">{player.player_name}</span>
                    {!player.is_present && (
                      <span className="text-[10px] text-amber-400 bg-amber-950/60 px-1.5 rounded">
                        absent
                      </span>
                    )}
                  </div>

                  <button
                    onClick={() => handleTogglePresence(player.player_id, player.player_name, player.is_present)}
                    disabled={isSubmitting}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold active:scale-95 transition-all ${
                      player.is_present
                        ? 'bg-red-950/60 text-red-300 hover:bg-red-900/60 border border-red-800/40'
                        : 'bg-cricket-950 text-cricket-300 hover:bg-cricket-900 border border-cricket-800/50'
                    }`}
                  >
                    {player.is_present ? 'Mark Absent' : 'Mark Present'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-800 shrink-0">
          <button
            onClick={onClose}
            className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs active:scale-98 transition-all"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
