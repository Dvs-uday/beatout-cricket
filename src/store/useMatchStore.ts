import { create } from 'zustand';
import { supabase, isConfigured } from '../lib/supabase';
import { offlineQueue } from '../lib/offlineQueue';
import { useAdminStore } from './useAdminStore';
import { 
  Player, 
  Match, 
  MatchPlayer, 
  Round, 
  Innings, 
  DismissalType 
} from '../types';

interface MatchStoreState {
  players: Player[];
  currentMatch: Match | null;
  matchPlayers: (MatchPlayer & { player_name: string })[];
  rounds: Round[];
  currentRound: Round | null;
  currentInnings: (Innings & { batsman_name?: string }) | null;
  roundInnings: (Innings & { batsman_name?: string; bowler_name?: string })[];
  matchInnings: (Innings & { batsman_name?: string; bowler_name?: string })[];
  isLoading: boolean;
  error: string | null;
  syncStatus: 'synced' | 'syncing' | 'offline' | 'error';
  pendingQueueCount: number;

  // Actions
  fetchPlayers: () => Promise<void>;
  fetchActiveMatch: () => Promise<void>;
  initRealtime: () => () => void;
  
  // Scorer mutations (via offlineQueue RPCs)
  createMatch: (title: string, date: string, playerIds: string[]) => Promise<string | null>;
  startMatch: (matchId: string) => Promise<boolean>;
  startInnings: (batsmanId: string) => Promise<boolean>;
  pauseInnings: () => Promise<boolean>;
  resumeInnings: () => Promise<boolean>;
  recordOut: (bowlerId: string, outType: DismissalType) => Promise<boolean>;
  skipBatsman: (playerId: string, moveToEnd: boolean) => Promise<boolean>;
  undoLastAction: () => Promise<boolean>;
  endRound: () => Promise<boolean>;
  startNextRound: () => Promise<boolean>;
  endMatch: () => Promise<boolean>;
  addLatePlayer: (playerId: string) => Promise<boolean>;
  createAndAddMatchPlayer: (name: string) => Promise<boolean>;
  swapBattingOrder: (playerId1: string, playerId2: string) => Promise<boolean>;
  resetAllData: () => Promise<boolean>;
  setPlayerPresence: (playerId: string, isPresent: boolean) => Promise<boolean>;
  updateBattingOrder: (playerOrders: { player_id: string; batting_order: number }[]) => Promise<boolean>;
  
  // Player management
  addPlayer: (
    name: string,
    battingStyle?: string,
    bowlingHand?: string,
    bowlingStyle?: string,
    playerRole?: string
  ) => Promise<boolean>;
  bulkAddPlayers: (names: string[]) => Promise<number>;
  updatePlayer: (
    playerId: string,
    name: string,
    isActive: boolean,
    battingStyle?: string,
    bowlingHand?: string,
    bowlingStyle?: string,
    playerRole?: string
  ) => Promise<boolean>;
  
  // Clear error
  clearError: () => void;
}

export const useMatchStore = create<MatchStoreState>((set, get) => ({
  players: [],
  currentMatch: null,
  matchPlayers: [],
  rounds: [],
  currentRound: null,
  currentInnings: null,
  roundInnings: [],
  matchInnings: [],
  isLoading: false,
  error: null,
  syncStatus: 'synced',
  pendingQueueCount: 0,

  fetchPlayers: async () => {
    try {
      const { data, error } = await supabase
        .from('players')
        .select('*')
        .order('name', { ascending: true });
        
      if (error) throw error;
      set({ players: data || [] });
    } catch (err: any) {
      console.warn('Failed to load players:', err.message);
    }
  },

  fetchActiveMatch: async () => {
    set({ isLoading: true, error: null });
    try {
      // Prioritize active (live or setup) match first
      const { data: activeMatches, error: activeErr } = await supabase
        .from('matches')
        .select('*')
        .in('status', ['live', 'setup'])
        .order('created_at', { ascending: false })
        .limit(1);

      if (activeErr) throw activeErr;

      let match = activeMatches && activeMatches.length > 0 ? activeMatches[0] : null;

      // If no live/setup match, fetch latest completed match
      if (!match) {
        const { data: recentMatches, error: recentErr } = await supabase
          .from('matches')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(1);

        if (recentErr) throw recentErr;
        match = recentMatches && recentMatches.length > 0 ? recentMatches[0] : null;
      }

      if (!match) {
        set({
          currentMatch: null,
          matchPlayers: [],
          rounds: [],
          currentRound: null,
          currentInnings: null,
          roundInnings: [],
          matchInnings: [],
          isLoading: false
        });
        return;
      }

      // Fetch squad for current match
      const { data: squadData, error: squadErr } = await supabase
        .from('match_players')
        .select(`
          id, match_id, player_id, batting_order, is_present, created_at,
          player:players(id, name, is_active)
        `)
        .eq('match_id', match.id)
        .order('batting_order', { ascending: true });

      if (squadErr) throw squadErr;

      const formattedSquad = (squadData || []).map((sp: any) => ({
        id: sp.id,
        match_id: sp.match_id,
        player_id: sp.player_id,
        batting_order: sp.batting_order,
        is_present: sp.is_present,
        created_at: sp.created_at,
        player_name: sp.player?.name || 'Unknown',
        player: sp.player
      }));

      // Fetch rounds
      const { data: roundsData, error: roundsErr } = await supabase
        .from('rounds')
        .select('*')
        .eq('match_id', match.id)
        .order('round_number', { ascending: true });

      if (roundsErr) throw roundsErr;
      const rounds = roundsData || [];
      const currentRound = rounds.find(r => r.status === 'live') || rounds[rounds.length - 1] || null;

      // Fetch all innings for match
      const { data: inningsData, error: inningsErr } = await supabase
        .from('innings')
        .select(`
          *,
          batsman:players!innings_batsman_id_fkey(name),
          bowler:players!innings_bowler_id_fkey(name)
        `)
        .eq('match_id', match.id)
        .order('sequence_no', { ascending: true });

      if (inningsErr) throw inningsErr;

      const formattedInnings = (inningsData || []).map((inn: any) => ({
        ...inn,
        batsman_name: inn.batsman?.name || 'Unknown',
        bowler_name: inn.bowler?.name || undefined
      }));

      const roundInnings = currentRound 
        ? formattedInnings.filter(inn => inn.round_id === currentRound.id) 
        : [];

      // Currently active innings has ended_at = null (only if match is active)
      const currentInnings = (match.status === 'completed')
        ? null
        : (formattedInnings.find(inn => inn.ended_at === null) || null);

      set({
        currentMatch: match,
        matchPlayers: formattedSquad,
        rounds,
        currentRound,
        currentInnings,
        roundInnings,
        matchInnings: formattedInnings,
        isLoading: false
      });
    } catch (err: any) {
      set({ isLoading: false, error: err.message });
    }
  },

  initRealtime: () => {
    // Subscribe to offline queue status updates
    const unsubQueue = offlineQueue.subscribe((status, count) => {
      set({ syncStatus: status, pendingQueueCount: count });
    });

    if (!isConfigured) {
      return () => unsubQueue();
    }

    const channel = supabase
      .channel('beatout_live_channel')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, () => {
        get().fetchActiveMatch();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rounds' }, () => {
        get().fetchActiveMatch();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'innings' }, () => {
        get().fetchActiveMatch();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'match_players' }, () => {
        get().fetchActiveMatch();
      })
      .subscribe();

    return () => {
      unsubQueue();
      supabase.removeChannel(channel);
    };
  },

  createMatch: async (title: string, date: string, playerIds: string[]) => {
    const pin = useAdminStore.getState().pin;
    if (!pin) {
      set({ error: 'Admin PIN required to create match' });
      return null;
    }

    set({ isLoading: true, error: null });
    try {
      const matchId = await offlineQueue.enqueueAction('create_match', {
        p_pin: pin,
        p_title: title,
        p_date: date,
        p_player_ids: playerIds
      });

      await get().fetchActiveMatch();
      return matchId;
    } catch (err: any) {
      set({ isLoading: false, error: err.message });
      return null;
    }
  },

  startMatch: async (matchId: string) => {
    const pin = useAdminStore.getState().pin;
    if (!pin) return false;

    set({ isLoading: true });
    try {
      await offlineQueue.enqueueAction('start_match', {
        p_pin: pin,
        p_match_id: matchId
      });
      await get().fetchActiveMatch();
      return true;
    } catch (err: any) {
      set({ isLoading: false, error: err.message });
      return false;
    }
  },

  startInnings: async (batsmanId: string) => {
    const pin = useAdminStore.getState().pin;
    const { currentMatch, currentRound } = get();
    if (!pin || !currentMatch || !currentRound) return false;

    try {
      await offlineQueue.enqueueAction('start_innings', {
        p_pin: pin,
        p_match_id: currentMatch.id,
        p_round_id: currentRound.id,
        p_batsman_id: batsmanId
      });
      await get().fetchActiveMatch();
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  pauseInnings: async () => {
    const pin = useAdminStore.getState().pin;
    const { currentInnings } = get();
    if (!pin || !currentInnings) return false;

    try {
      await offlineQueue.enqueueAction('pause_innings', {
        p_pin: pin,
        p_innings_id: currentInnings.id
      });
      await get().fetchActiveMatch();
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  resumeInnings: async () => {
    const pin = useAdminStore.getState().pin;
    const { currentInnings } = get();
    if (!pin || !currentInnings) return false;

    try {
      await offlineQueue.enqueueAction('resume_innings', {
        p_pin: pin,
        p_innings_id: currentInnings.id
      });
      await get().fetchActiveMatch();
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  recordOut: async (bowlerId: string, outType: DismissalType) => {
    const pin = useAdminStore.getState().pin;
    const { currentInnings } = get();
    if (!pin || !currentInnings) return false;

    try {
      await offlineQueue.enqueueAction('record_out', {
        p_pin: pin,
        p_innings_id: currentInnings.id,
        p_bowler_id: bowlerId,
        p_out_type: outType
      });
      await get().fetchActiveMatch();
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  skipBatsman: async (playerId: string, moveToEnd: boolean) => {
    const pin = useAdminStore.getState().pin;
    const { currentMatch } = get();
    if (!pin || !currentMatch) return false;

    try {
      await offlineQueue.enqueueAction('skip_batsman', {
        p_pin: pin,
        p_match_id: currentMatch.id,
        p_player_id: playerId,
        p_move_to_end: moveToEnd
      });
      await get().fetchActiveMatch();
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  undoLastAction: async () => {
    const pin = useAdminStore.getState().pin;
    const { currentMatch } = get();
    if (!pin || !currentMatch) return false;

    try {
      await offlineQueue.enqueueAction('undo_last_action', {
        p_pin: pin,
        p_match_id: currentMatch.id
      });
      await get().fetchActiveMatch();
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  endRound: async () => {
    const pin = useAdminStore.getState().pin;
    const { currentRound } = get();
    if (!pin || !currentRound) return false;

    try {
      await offlineQueue.enqueueAction('end_round', {
        p_pin: pin,
        p_round_id: currentRound.id
      });
      await get().fetchActiveMatch();
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  startNextRound: async () => {
    const pin = useAdminStore.getState().pin;
    const { currentMatch } = get();
    if (!pin || !currentMatch) return false;

    try {
      await offlineQueue.enqueueAction('start_next_round', {
        p_pin: pin,
        p_match_id: currentMatch.id
      });
      await get().fetchActiveMatch();
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  endMatch: async () => {
    const pin = useAdminStore.getState().pin;
    const { currentMatch } = get();
    if (!pin || !currentMatch) return false;

    try {
      await offlineQueue.enqueueAction('end_match', {
        p_pin: pin,
        p_match_id: currentMatch.id
      });
      // Immediately set completed in local state so UI updates instantaneously
      set((state) => ({
        currentInnings: null,
        currentMatch: state.currentMatch ? { ...state.currentMatch, status: 'completed' } : null
      }));
      await get().fetchActiveMatch();
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  addLatePlayer: async (playerId: string) => {
    const pin = useAdminStore.getState().pin;
    const { currentMatch } = get();
    if (!pin || !currentMatch) return false;

    try {
      await offlineQueue.enqueueAction('add_match_player', {
        p_pin: pin,
        p_match_id: currentMatch.id,
        p_player_id: playerId
      });
      await get().fetchActiveMatch();
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  createAndAddMatchPlayer: async (name: string) => {
    const pin = useAdminStore.getState().pin;
    const { currentMatch } = get();
    if (!pin || !currentMatch) return false;

    try {
      await offlineQueue.enqueueAction('create_and_add_match_player', {
        p_pin: pin,
        p_match_id: currentMatch.id,
        p_player_name: name.trim()
      });
      await get().fetchPlayers();
      await get().fetchActiveMatch();
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  swapBattingOrder: async (playerId1: string, playerId2: string) => {
    const pin = useAdminStore.getState().pin;
    const { currentMatch } = get();
    if (!pin || !currentMatch) return false;

    try {
      await offlineQueue.enqueueAction('swap_batting_order', {
        p_pin: pin,
        p_match_id: currentMatch.id,
        p_player_id_1: playerId1,
        p_player_id_2: playerId2
      });
      await get().fetchActiveMatch();
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  resetAllData: async () => {
    const pin = useAdminStore.getState().pin;
    if (!pin) return false;

    try {
      await offlineQueue.enqueueAction('reset_all_data', {
        p_pin: pin
      });
      await get().fetchPlayers();
      await get().fetchActiveMatch();
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  setPlayerPresence: async (playerId: string, isPresent: boolean) => {
    const pin = useAdminStore.getState().pin;
    const { currentMatch } = get();
    if (!pin || !currentMatch) return false;

    try {
      await offlineQueue.enqueueAction('set_player_presence', {
        p_pin: pin,
        p_match_id: currentMatch.id,
        p_player_id: playerId,
        p_is_present: isPresent
      });
      await get().fetchActiveMatch();
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  updateBattingOrder: async (playerOrders: { player_id: string; batting_order: number }[]) => {
    const pin = useAdminStore.getState().pin;
    const { currentMatch } = get();
    if (!pin || !currentMatch) return false;

    try {
      await offlineQueue.enqueueAction('update_match_batting_order', {
        p_pin: pin,
        p_match_id: currentMatch.id,
        p_player_orders: playerOrders
      });
      await get().fetchActiveMatch();
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  addPlayer: async (
    name: string,
    battingStyle?: string,
    bowlingHand?: string,
    bowlingStyle?: string,
    playerRole?: string
  ) => {
    const pin = useAdminStore.getState().pin;
    if (!pin) return false;

    try {
      await offlineQueue.enqueueAction('add_player', {
        p_pin: pin,
        p_name: name,
        p_batting_style: battingStyle || 'right_hand',
        p_bowling_hand: bowlingHand || 'right_arm',
        p_bowling_style: bowlingStyle || 'pace',
        p_player_role: playerRole || 'all_rounder'
      });
      await get().fetchPlayers();
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  bulkAddPlayers: async (names: string[]) => {
    const pin = useAdminStore.getState().pin;
    if (!pin) return 0;

    try {
      const count = await offlineQueue.enqueueAction('bulk_add_players', {
        p_pin: pin,
        p_names: names
      });
      await get().fetchPlayers();
      return count || names.length;
    } catch (err: any) {
      set({ error: err.message });
      return 0;
    }
  },

  updatePlayer: async (
    playerId: string,
    name: string,
    isActive: boolean,
    battingStyle?: string,
    bowlingHand?: string,
    bowlingStyle?: string,
    playerRole?: string
  ) => {
    const pin = useAdminStore.getState().pin;
    if (!pin) return false;

    try {
      await offlineQueue.enqueueAction('update_player', {
        p_pin: pin,
        p_player_id: playerId,
        p_name: name,
        p_is_active: isActive,
        p_batting_style: battingStyle || 'right_hand',
        p_bowling_hand: bowlingHand || 'right_arm',
        p_bowling_style: bowlingStyle || 'pace',
        p_player_role: playerRole || 'all_rounder'
      });
      await get().fetchPlayers();
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  clearError: () => set({ error: null })
}));
