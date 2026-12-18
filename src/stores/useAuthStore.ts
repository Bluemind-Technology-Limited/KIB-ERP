import { create } from 'zustand';
import { type RolePermissions, type User } from '../types';
import { supabase } from '../lib/supabase';
import { axiosClient } from '../lib/axiosClient';
import { GENERIC_ERROR_MESSAGE } from '../lib/httpMessages';

interface AuthState {
  user: User | null;
  token: string | null;
  /** Effective role permissions (visible views + module actions). */
  permissions: RolePermissions | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  /** Sign in via Supabase Auth, then fetch the app user (role) from the backend. */
  login: (email: string, password: string) => Promise<{ success: boolean; message?: string }>;
  /** Restore session on app boot (Supabase persists the session). */
  initialize: () => Promise<void>;
  logout: () => Promise<void>;
  setSession: (user: User | null, token: string | null) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  permissions: null,
  isLoading: true,
  isAuthenticated: false,

  login: async (email, password) => {
    if (!supabase) {
      return { success: false, message: 'Supabase is not configured. Add VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY to kib-ERP/.env' };
    }
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;

      const token = data.session?.access_token ?? null;

      // Fetch the app user (with role) and its permissions from the backend.
      let appUser: User | null = null;
      let appPermissions: RolePermissions | null = null;
      try {
        const res = await axiosClient.get<{ user: User; permissions?: RolePermissions }>('/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
          // The sign-in screen reports its own outcome — suppress the global toast.
          toast: false,
        });
        appUser = res.data.user;
        appPermissions = res.data.permissions ?? null;
      } catch (err: any) {
        const status = err?.response?.status;
        if (status === 403 || status === 404) {
          // Token is valid but the Prisma profile is missing / inactive.
          return {
            success: false,
            message: 'Signed in with Supabase, but no app profile was found. Run the backend seed script (pnpm db:seed).',
          };
        }
        // Anything else is a network / server problem — never surface internals.
        return { success: false, message: GENERIC_ERROR_MESSAGE };
      }

      set({
        user: appUser,
        token,
        permissions: appPermissions,
        isAuthenticated: true,
        isLoading: false,
      });
      localStorage.setItem('kib_auth_token', token ?? '');
      return { success: true };
    } catch (err: any) {
      // Supabase owns the user-facing auth copy here (e.g. "Invalid login
      // credentials"), so pass its message through and fall back to the generic
      // sentence when it has nothing useful to say.
      const message = typeof err?.message === 'string' && err.message.trim() ? err.message : GENERIC_ERROR_MESSAGE;
      return { success: false, message };
    }
  },

  initialize: async () => {
    if (!supabase) {
      set({ isLoading: false, isAuthenticated: false });
      return;
    }
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token ?? null;
    if (!token) {
      set({ isLoading: false, isAuthenticated: false });
      return;
    }
    try {
      // The pooler can briefly reject connections right after a cold start;
      // retry server/network failures before treating the session as gone.
      let res: { data: { user: User; permissions?: RolePermissions } } | null = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          res = await axiosClient.get<{ user: User; permissions?: RolePermissions }>('/auth/me', {
            headers: { Authorization: `Bearer ${token}` },
            toast: false,
          });
          break;
        } catch (err: any) {
          const status = err?.response?.status;
          const transient = !status || status >= 500;
          if (!transient || attempt === 2) throw err;
          await new Promise((resolve) => setTimeout(resolve, 800 * (attempt + 1)));
        }
      }
      if (!res) throw new Error('No profile response');
      set({
        user: res.data.user,
        token,
        permissions: res.data.permissions ?? null,
        isAuthenticated: true,
        isLoading: false,
      });
      localStorage.setItem('kib_auth_token', token);
    } catch {
      set({ isLoading: false, isAuthenticated: false });
    }
  },

  logout: async () => {
    await supabase?.auth.signOut();
    localStorage.removeItem('kib_auth_token');
    set({ user: null, token: null, permissions: null, isAuthenticated: false });
  },

  setSession: (user, token) => {
    if (token) localStorage.setItem('kib_auth_token', token);
    else localStorage.removeItem('kib_auth_token');
    set({ user, token, isAuthenticated: !!user });
  },

  clearSession: () => {
    localStorage.removeItem('kib_auth_token');
    set({ user: null, token: null, permissions: null, isAuthenticated: false });
  },
}));
