import React, { useState } from 'react';
import { 
  KeyRound, 
  Lock, 
  Unlock, 
  Download, 
  Trash2, 
  Database, 
  HelpCircle, 
  PlusCircle, 
  CheckCircle2, 
  AlertTriangle 
} from 'lucide-react';
import { useAdminStore } from '../../store/useAdminStore';
import { useMatchStore } from '../../store/useMatchStore';
import { useToast } from '../layout/ToastContainer';
import { isConfigured, supabase } from '../../lib/supabase';
import { exportToCSV } from '../../lib/formatters';
import { ConfirmDialog } from '../common/ConfirmDialog';

interface AdminSettingsViewProps {
  onStartNewMatch: () => void;
  onOpenPinModal: () => void;
}

export const AdminSettingsView: React.FC<AdminSettingsViewProps> = ({
  onStartNewMatch,
  onOpenPinModal,
}) => {
  const { isAdmin, pin, logout, changePin } = useAdminStore();
  const { players, resetAllData } = useMatchStore();
  const { showToast } = useToast();

  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [isChangingPin, setIsChangingPin] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const handleResetData = async () => {
    setConfirmResetOpen(false);
    setIsResetting(true);
    try {
      const ok = await resetAllData();
      if (ok) {
        showToast('All matches and players cleared successfully!', 'info');
      }
    } finally {
      setIsResetting(false);
    }
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldPin || !newPin) return;

    if (newPin !== confirmPin) {
      showToast('New PIN and Confirm PIN do not match', 'error');
      return;
    }

    if (newPin.length < 4 || newPin.length > 8) {
      showToast('PIN must be 4 to 8 digits', 'warning');
      return;
    }

    setIsChangingPin(true);
    try {
      const res = await changePin(oldPin, newPin);
      if (res.success) {
        showToast('Admin PIN successfully updated!', 'success');
        setOldPin('');
        setNewPin('');
        setConfirmPin('');
      } else {
        showToast(res.error || 'Failed to update PIN', 'error');
      }
    } finally {
      setIsChangingPin(false);
    }
  };

  const handleExportAllPlayers = () => {
    const headers = ['Player ID', 'Name', 'Active Status', 'Created At'];
    const rows = players.map(p => [p.id, p.name, p.is_active ? 'Active' : 'Inactive', p.created_at || '']);
    exportToCSV('BeatOut_All_Players', headers, rows);
    showToast('Players CSV downloaded!', 'success');
  };

  return (
    <div className="max-w-md mx-auto px-4 py-3 space-y-4 pb-24 select-none">
      {/* Header */}
      <div>
        <h2 className="text-base font-black text-white flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-cricket-400" />
          <span>Admin & Scorer Settings</span>
        </h2>
        <p className="text-xs text-slate-400">PIN security, match setup, and database exports</p>
      </div>

      {/* MATCH SETUP SHORTCUT */}
      <div className="bg-gradient-to-r from-cricket-950 via-slate-900 to-slate-900 border border-cricket-500/40 rounded-2xl p-4 shadow-xl">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-black text-white">Create New Match</h3>
            <p className="text-xs text-slate-400 mt-0.5">Pick squad from {players.length} players & shuffle batting order</p>
          </div>
          <button
            onClick={onStartNewMatch}
            className="px-3.5 py-2 rounded-xl bg-cricket-600 hover:bg-cricket-500 text-white font-bold text-xs shadow-lg active:scale-95 transition-all flex items-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Setup</span>
          </button>
        </div>
      </div>

      {/* SCORER AUTH STATUS */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isAdmin ? (
              <Unlock className="w-4 h-4 text-cricket-400" />
            ) : (
              <Lock className="w-4 h-4 text-slate-400" />
            )}
            <span className="text-xs font-bold text-white">
              {isAdmin ? 'Scorer Mode (Unlocked)' : 'Viewer Mode (Read-Only)'}
            </span>
          </div>

          {isAdmin ? (
            <button
              onClick={logout}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-red-400 border border-slate-700 text-xs font-bold active:scale-95 transition-all"
            >
              Lock Session
            </button>
          ) : (
            <button
              onClick={onOpenPinModal}
              className="px-3 py-1.5 rounded-xl bg-cricket-600 hover:bg-cricket-500 text-white text-xs font-bold active:scale-95 transition-all"
            >
              Enter PIN
            </button>
          )}
        </div>

        <p className="text-[11px] text-slate-400">
          {isAdmin 
            ? 'You have full scoring rights. Keep your device unlocked during play.'
            : 'Enter the Admin PIN to unlock live scoring controls.'}
        </p>
      </div>

      {/* CHANGE PIN (ADMIN ONLY) */}
      {isAdmin && (
        <form onSubmit={handleChangePin} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
          <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
            Change Admin PIN
          </h3>

          <div>
            <label className="text-[11px] text-slate-400 block mb-1">Current PIN</label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={oldPin}
              onChange={e => setOldPin(e.target.value)}
              placeholder="Enter current PIN..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cricket-500"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">New PIN</label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={8}
                value={newPin}
                onChange={e => setNewPin(e.target.value)}
                placeholder="4-8 digits"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cricket-500"
                required
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Confirm PIN</label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={8}
                value={confirmPin}
                onChange={e => setConfirmPin(e.target.value)}
                placeholder="Re-enter"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cricket-500"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isChangingPin || !oldPin || !newPin}
            className="w-full py-2.5 rounded-xl bg-cricket-600 hover:bg-cricket-500 disabled:bg-slate-800 text-white font-bold text-xs active:scale-95 transition-all shadow-md"
          >
            {isChangingPin ? 'Updating PIN...' : 'Update Admin PIN'}
          </button>
        </form>
      )}

      {/* EXPORT DATA & RESET */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
        <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
          Backup & Data Management
        </h3>
        <p className="text-[11px] text-slate-400">
          Download CSV files or clear data for a fresh season.
        </p>

        <button
          onClick={handleExportAllPlayers}
          className="w-full py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold active:scale-95 transition-all flex items-center justify-center gap-2"
        >
          <Download className="w-3.5 h-3.5 text-cricket-400" />
          <span>Export All Players (CSV)</span>
        </button>

        {isAdmin && (
          <button
            onClick={() => setConfirmResetOpen(true)}
            disabled={isResetting}
            className="w-full py-2.5 px-3 rounded-xl bg-red-950/60 hover:bg-red-900/60 text-red-300 border border-red-800/40 text-xs font-bold active:scale-95 transition-all flex items-center justify-center gap-2"
          >
            <Trash2 className="w-3.5 h-3.5 text-red-400" />
            <span>Reset / Wipe All Matches & Players</span>
          </button>
        )}
      </div>

      {/* DATABASE & SYSTEM STATUS */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 space-y-2 text-xs text-slate-400">
        <div className="flex items-center justify-between">
          <span className="font-bold text-slate-300">Supabase Database:</span>
          <span className={`font-mono text-[11px] font-bold ${isConfigured ? 'text-cricket-400' : 'text-amber-400'}`}>
            {isConfigured ? 'Connected' : 'Placeholder Mode (Setup in .env)'}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="font-bold text-slate-300">PWA Status:</span>
          <span className="text-cricket-400 font-bold font-mono text-[11px]">Installable & Offline Shell Ready</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="font-bold text-slate-300">Current Admin PIN:</span>
          <span className="font-mono text-cricket-400 font-bold">9099</span>
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmResetOpen}
        title="Wipe All Matches & Players"
        message="Are you sure you want to delete all matches, innings, and player rosters? This cannot be undone."
        confirmLabel="Wipe Everything"
        isDestructive={true}
        onConfirm={handleResetData}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
};
