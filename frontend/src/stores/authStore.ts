import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User, AuthTokens } from '@/types/auth';
import api from '@/lib/api';

const TOKEN_KEY = 'auth-storage';

/** Normalize user from API: ensure tenantId is string (API may return populated object) */
function normalizeUser(user: any): User {
  const tenantId =
    typeof user?.tenantId === 'string'
      ? user.tenantId
      : user?.tenantId?._id?.toString?.() ?? user?.tenantId?.toString?.() ?? '';
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    tenantId,
    tenantName: user.tenantName ?? user?.tenantId?.name,
  };
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  /** True after persist has rehydrated from storage; used to avoid auth decisions before we have tokens */
  _hasHydrated: boolean;
  setUser: (user: User | null) => void;
  setTokens: (accessToken: string, refreshToken: string) => void;
  setAuth: (user: User, tokens: AuthTokens) => void;
  logout: () => void;
  clearError: () => void;
  fetchMe: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
      _hasHydrated: false,

      setUser: (user) =>
        set({
          user: user ? normalizeUser(user) : null,
          isAuthenticated: !!user,
        }),

      setTokens: (accessToken, refreshToken) =>
        set({
          accessToken,
          refreshToken,
        }),

      setAuth: (user, tokens) =>
        set({
          user: normalizeUser(user),
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          isAuthenticated: true,
          error: null,
        }),

      logout: () => {
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          isAuthenticated: false,
          error: null,
        });
      },

      clearError: () => set({ error: null }),

      fetchMe: async () => {
        const token = get().accessToken;
        if (!token) return;

        set({ isLoading: true, error: null });
        try {
          const { data } = await api.get<{ success: boolean; data: { user: User } }>('/auth/me');
          if (data.success && data.data.user) {
            set({ user: normalizeUser(data.data.user), isAuthenticated: true });
          }
        } catch {
          // Do not clear auth state here. 401 is handled by api interceptor (refresh or logout).
          // Other errors (network, 500) should not log the user out.
        } finally {
          set({ isLoading: false });
        }
      },
    }),
    {
      name: TOKEN_KEY,
      partialize: (state) => ({
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (storedState) => {
        // Mark rehydration complete so ProtectedRoute can make auth decisions
        useAuthStore.setState({ _hasHydrated: true });
        // If we have tokens from storage, treat as authenticated (isAuthenticated may not have been persisted in old sessions)
        if (storedState?.accessToken) {
          useAuthStore.setState({ isAuthenticated: true });
        }
        // Normalize user when rehydrating (persisted state may have tenantId as object)
        if (storedState?.user) {
          const normalized = normalizeUser(storedState.user);
          useAuthStore.setState({ user: normalized });
        }
      },
    }
  )
);
