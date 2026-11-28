import { create } from 'zustand';
import { callRpc } from '../lib/supabase';

interface AdminState {
  pin: string | null;
  username: string | null;
  isAdmin: boolean;
  isLoading: boolean;
  error: string | null;
  login: (usernameOrPassword: string, password?: string) => Promise<boolean>;
  logout: () => void;
  changePin: (oldPin: string, newPin: string) => Promise<{ success: boolean; error?: string }>;
  clearError: () => void;
}

const STORAGE_KEY = 'beatout_admin_pin';

export const useAdminStore = create<AdminState>((set, get) => ({
  pin: typeof window !== 'undefined' ? sessionStorage.getItem(STORAGE_KEY) || localStorage.getItem(STORAGE_KEY) : null,
  username: typeof window !== 'undefined' && (sessionStorage.getItem(STORAGE_KEY) || localStorage.getItem(STORAGE_KEY)) ? 'admin' : null,
  isAdmin: typeof window !== 'undefined' ? Boolean(sessionStorage.getItem(STORAGE_KEY) || localStorage.getItem(STORAGE_KEY)) : false,
  isLoading: false,
  error: null,

  login: async (usernameOrPassword: string, password?: string) => {
    set({ isLoading: true, error: null });

    let user = 'admin';
    let pass = usernameOrPassword;

    if (password !== undefined) {
      user = usernameOrPassword.trim().toLowerCase();
      pass = password;
    }

    if (user !== 'admin') {
      set({ isLoading: false, error: 'Invalid username. Only "admin" is authorized.' });
      return false;
    }

    const cleanPass = pass.trim();

    try {
      const { data, error } = await callRpc<boolean>('verify_admin_pin', { p_pin: cleanPass });
      
      if (error) {
        set({ isLoading: false, error: error.message });
        return false;
      }

      if (data === true) {
        sessionStorage.setItem(STORAGE_KEY, cleanPass);
        localStorage.setItem(STORAGE_KEY, cleanPass);
        set({ pin: cleanPass, username: 'admin', isAdmin: true, isLoading: false, error: null });
        return true;
      } else {
        set({ isLoading: false, error: 'Incorrect password. Please try again.' });
        return false;
      }
    } catch (err: any) {
      set({ isLoading: false, error: err.message || 'Failed to verify password' });
      return false;
    }
  },

  logout: () => {
    sessionStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY);
    set({ pin: null, username: null, isAdmin: false, error: null });
  },

  changePin: async (oldPin: string, newPin: string) => {
    set({ isLoading: true, error: null });
    try {
      const { error } = await callRpc<boolean>('change_admin_pin', {
        p_old_pin: oldPin.trim(),
        p_new_pin: newPin.trim()
      });

      if (error) {
        set({ isLoading: false, error: error.message });
        return { success: false, error: error.message };
      }

      // Update stored pin to the new pin
      const cleanNewPin = newPin.trim();
      sessionStorage.setItem(STORAGE_KEY, cleanNewPin);
      localStorage.setItem(STORAGE_KEY, cleanNewPin);
      set({ pin: cleanNewPin, isAdmin: true, isLoading: false, error: null });
      return { success: true };
    } catch (err: any) {
      set({ isLoading: false, error: err.message });
      return { success: false, error: err.message };
    }
  },

  clearError: () => set({ error: null })
}));
