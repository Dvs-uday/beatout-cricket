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
  Sparkles
} from 'lucide-react';
import { useMatchStore } from '../../store/useMatchStore';
import { useAdminStore } from '../../store/useAdminStore';
import { useToast } from '../layout/ToastContainer';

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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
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

  const handleStartRename = (id: string, currentName: string) => {
    if (!isAdmin) {
      onOpenPinModal(() => {
        setEditingId(id);
        setEditName(currentName);
      });
      return;
    }
    setEditingId(id);
    setEditName(currentName);
  };

  const handleSaveRename = async (id: string, isActive: boolean) => {
    const clean = editName.trim();
    if (!clean) return;

    const executeRename = async () => {
      setIsSubmitting(true);
      try {
        const ok = await updatePlayer(id, clean, isActive);
        if (ok) {
          setEditingId(null);
          showToast('Player updated', 'success');
        }
      } finally {
        setIsSubmitting(false);
      }
    };

    if (!isAdmin) {
      onOpenPinModal(executeRename);
      return;
    }

    await executeRename();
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
      <div className="space-y-1.5">
        {filteredPlayers.map(player => {
          const isEditing = editingId === player.id;

          return (
            <div
              key={player.id}
              className={`p-3 rounded-2xl flex items-center justify-between border transition-all ${
                player.is_active
                  ? 'bg-slate-900/90 border-slate-800 text-white'
                  : 'bg-slate-950/60 border-slate-900 text-slate-400 opacity-60'
              }`}
            >
              {isEditing ? (
                <div className="flex-1 flex items-center gap-2 mr-2">
                  <input
                    type="text"
                    value={editName}
                    onChange={e => setEditName(e.target.value)}
                    className="flex-1 bg-slate-800 border border-cricket-500 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none"
                    autoFocus
                  />
                  <button
                    onClick={() => handleSaveRename(player.id, player.is_active)}
                    className="p-1.5 bg-cricket-600 text-white rounded-lg active:scale-90"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setEditingId(null)}
                    className="p-1.5 bg-slate-800 text-slate-400 rounded-lg active:scale-90"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 truncate">
                  <span className={`w-2 h-2 rounded-full ${player.is_active ? 'bg-cricket-500' : 'bg-slate-600'}`} />
                  <span className="font-semibold text-xs truncate">{player.name}</span>
                  {!player.is_active && (
                    <span className="text-[10px] text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded">
                      inactive
                    </span>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => handleStartRename(player.id, player.name)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg active:scale-90"
                  title="Rename"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => handleToggleActive(player.id, player.name, player.is_active)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold active:scale-95 transition-all ${
                    player.is_active
                      ? 'bg-slate-800 text-slate-400 hover:text-red-400'
                      : 'bg-cricket-950 text-cricket-400 border border-cricket-800'
                  }`}
                  title={player.is_active ? 'Deactivate' : 'Reactivate'}
                >
                  {player.is_active ? 'Deactivate' : 'Reactivate'}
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
    </div>
  );
};
