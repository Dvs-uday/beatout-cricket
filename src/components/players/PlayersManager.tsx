import React, { useState, useMemo } from 'react';
import { 
  Users, 
  UserPlus, 
  UserCheck, 
  UserX, 
  Edit2, 
  Check, 
  X, 
  Search, 
  ClipboardList,
  Sparkles,
  SlidersHorizontal
} from 'lucide-react';
import { useMatchStore } from '../../store/useMatchStore';
import { useAdminStore } from '../../store/useAdminStore';
import { useToast } from '../layout/ToastContainer';
import { PlayerEditModal } from './PlayerEditModal';
import { Player, BattingHand, BowlingHand, BowlingStyle, PlayerRole } from '../../types';

interface PlayersManagerProps {
  onOpenPinModal: (callback?: () => void) => void;
}

export const PlayersManager: React.FC<PlayersManagerProps> = ({ onOpenPinModal }) => {
  const { players, addPlayer, bulkAddPlayers, updatePlayer, fetchPlayers } = useMatchStore();
  const { isAdmin } = useAdminStore();
  const { showToast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [showBulkAdd, setShowBulkAdd] = useState(false);
  const [singleName, setSingleName] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const filteredPlayers = useMemo(() => {
    return players.filter(p =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase().trim())
    );
  }, [players, searchQuery]);

  const activeCount = useMemo(() => players.filter(p => p.is_active).length, [players]);

  const handleAddSingle = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = singleName.trim();
    if (!clean) return;

    const executeAdd = async () => {
      setIsSubmitting(true);
      try {
        const ok = await addPlayer(clean);
        if (ok) {
          setSingleName('');
          showToast(`Added ${clean} to players pool!`, 'success');
        }
      } finally {
        setIsSubmitting(false);
      }
    };

    if (!isAdmin) {
      onOpenPinModal(executeAdd);
      return;
    }

    await executeAdd();
  };

  const handleBulkAdd = async () => {
    const names = bulkText
      .split('\n')
      .map(n => n.trim())
      .filter(n => n.length > 0);

    if (names.length === 0) {
      showToast('Please enter at least one name', 'warning');
      return;
    }

    const executeBulk = async () => {
      setIsSubmitting(true);
      try {
        const count = await bulkAddPlayers(names);
        setBulkText('');
        setShowBulkAdd(false);
        showToast(`Added/Updated ${count} players!`, 'success');
      } finally {
        setIsSubmitting(false);
      }
    };

    if (!isAdmin) {
      onOpenPinModal(executeBulk);
      return;
    }

    await executeBulk();
  };

  const handleOpenEditModal = (player: Player) => {
    if (!isAdmin) {
      onOpenPinModal(() => {
        setEditingPlayer(player);
      });
      return;
    }
    setEditingPlayer(player);
  };

  const handleSavePlayerProfile = async (
    playerId: string,
    name: string,
    isActive: boolean,
    battingStyle: BattingHand,
    bowlingHand: BowlingHand,
    bowlingStyle: BowlingStyle,
    playerRole: PlayerRole
  ) => {
    const executeSave = async () => {
      setIsSubmitting(true);
      try {
        const ok = await updatePlayer(
          playerId,
          name,
          isActive,
          battingStyle,
          bowlingHand,
          bowlingStyle,
          playerRole
        );
        if (ok) {
          setEditingPlayer(null);
          showToast(`Updated ${name}'s profile!`, 'success');
        }
      } finally {
        setIsSubmitting(false);
      }
    };

    if (!isAdmin) {
      onOpenPinModal(executeSave);
      return;
    }

    await executeSave();
  };

  const handleToggleActive = async (id: string, name: string, currentActive: boolean) => {
    const executeToggle = async () => {
      setIsSubmitting(true);
      try {
        await updatePlayer(id, name, !currentActive);
        showToast(`${name} marked as ${!currentActive ? 'active' : 'inactive'}`, 'info');
      } finally {
        setIsSubmitting(false);
      }
    };

    if (!isAdmin) {
      onOpenPinModal(executeToggle);
      return;
    }

    await executeToggle();
  };

  return (
    <div className="max-w-md mx-auto px-3 xs:px-4 pt-2.5 xs:pt-3 space-y-4 pb-content-nav select-none">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-cricket-400" />
            <span>Player Roster ({activeCount} Active)</span>
          </h2>
          <p className="text-xs text-slate-400">Total {players.length} players in community pool</p>
        </div>

        <button
          onClick={() => setShowBulkAdd(prev => !prev)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold active:scale-95 transition-all"
        >
          <ClipboardList className="w-3.5 h-3.5 text-cricket-400" />
          <span>{showBulkAdd ? 'Cancel' : 'Bulk Paste'}</span>
        </button>
      </div>

      {/* Bulk Add Textarea Expandable Panel */}
      {showBulkAdd && (
        <div className="p-4 rounded-2xl bg-slate-900 border border-cricket-500/40 shadow-xl space-y-3 animate-in fade-in duration-150">
          <label className="text-xs font-bold text-slate-200 block">
            Paste Player Names (One per line)
          </label>
          <textarea
            rows={5}
            placeholder="Virat Kohli&#10;Rohit Sharma&#10;Jasprit Bumrah&#10;..."
            value={bulkText}
            onChange={e => setBulkText(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cricket-500 font-mono"
          />
          <button
            onClick={handleBulkAdd}
            disabled={isSubmitting}
            className="w-full min-h-[44px] rounded-xl bg-cricket-600 hover:bg-cricket-500 text-white font-bold text-xs active:scale-95 transition-all shadow-md"
          >
            {isSubmitting ? 'Importing...' : 'Add All Pasted Players'}
          </button>
        </div>
      )}

      {/* Add Single Player Bar */}
      <form onSubmit={handleAddSingle} className="flex gap-2">
        <input
          type="text"
          placeholder="Add new player name..."
          value={singleName}
          onChange={e => setSingleName(e.target.value)}
          className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cricket-500"
        />
        <button
          type="submit"
          disabled={!singleName.trim() || isSubmitting}
          className="min-h-[44px] px-4 rounded-xl bg-cricket-600 hover:bg-cricket-500 disabled:bg-slate-800 disabled:text-slate-600 text-white font-bold text-xs active:scale-95 transition-all flex items-center gap-1.5"
        >
          <UserPlus className="w-4 h-4" />
          <span>Add</span>
        </button>
      </form>

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Filter players by name..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cricket-500"
        />
      </div>

      {/* Player List */}
      <div className="space-y-2">
        {filteredPlayers.map(player => {
          const isLHB = player.batting_style === 'left_hand';
          const isBowlerNone = player.bowling_hand === 'none';
          const bowlingDesc = isBowlerNone
            ? 'No bowl'
            : `${player.bowling_hand === 'left_arm' ? 'LA' : 'RA'} ${player.bowling_style === 'spin' ? 'Spin' : 'Pace'}`;

          return (
            <div
              key={player.id}
              className={`p-3 rounded-2xl flex items-center justify-between border transition-all ${
                player.is_active
                  ? 'bg-slate-900/90 border-slate-800 text-white shadow-sm'
                  : 'bg-slate-950/60 border-slate-900 text-slate-400 opacity-60'
              }`}
            >
              {/* Tap to edit */}
              <div
                onClick={() => handleOpenEditModal(player)}
                className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1 mr-2 active:opacity-75 transition-opacity"
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${player.is_active ? 'bg-cricket-500' : 'bg-slate-600'}`} />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-xs truncate text-white">{player.name}</span>
                    
                    {/* Role badge */}
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                      player.player_role === 'batsman'
                        ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                        : player.player_role === 'bowler'
                        ? 'bg-cricket-500/20 text-cricket-400 border border-cricket-500/30'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    }`}>
                      {player.player_role === 'batsman' ? 'Batsman' : player.player_role === 'bowler' ? 'Bowler' : 'All-Rounder'}
                    </span>

                    {!player.is_active && (
                      <span className="text-[9px] text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded">
                        inactive
                      </span>
                    )}
                  </div>

                  {/* Batting & Bowling Style tags */}
                  <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1.5 font-medium">
                    <span className="text-slate-300">{isLHB ? 'LHB' : 'RHB'}</span>
                    <span>•</span>
                    <span className={player.bowling_style === 'spin' ? 'text-purple-300' : 'text-red-300'}>
                      {bowlingDesc}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => handleOpenEditModal(player)}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cricket-400 border border-slate-700/60 active:scale-90 transition-all flex items-center gap-1 text-[11px] font-bold"
                  title="Edit profile & style"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span className="hidden xs:inline">Edit</span>
                </button>

                <button
                  onClick={() => handleToggleActive(player.id, player.name, player.is_active)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold active:scale-95 transition-all ${
                    player.is_active
                      ? 'bg-slate-800/80 text-slate-400 hover:text-red-400 border border-slate-700/40'
                      : 'bg-cricket-950 text-cricket-400 border border-cricket-800'
                  }`}
                  title={player.is_active ? 'Deactivate' : 'Reactivate'}
                >
                  {player.is_active ? 'Active' : 'Off'}
                </button>
              </div>
            </div>
          );
        })}

        {filteredPlayers.length === 0 && (
          <p className="text-xs text-slate-400 text-center py-6">
            No players found matching "{searchQuery}"
          </p>
        )}
      </div>

      {/* Edit Player Profile Modal */}
      {editingPlayer && (
        <PlayerEditModal
          isOpen={Boolean(editingPlayer)}
          onClose={() => setEditingPlayer(null)}
          player={editingPlayer}
          onSave={handleSavePlayerProfile}
          isSubmitting={isSubmitting}
        />
      )}
    </div>
  );
};
