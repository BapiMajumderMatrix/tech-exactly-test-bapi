import api from '@/lib/api';
import type {
  LoginCredentials,
  RegisterCredentials,
  AuthResponse,
  RefreshResponse,
  MeResponse,
} from '@/types/auth';
import { useAuthStore } from '@/stores/authStore';

export const authService = {
  async login(credentials: LoginCredentials) {
    const { data } = await api.post<AuthResponse>('/auth/login', credentials);
    if (!data.success || !data.data?.user || !data.data?.tokens) {
      throw new Error('Invalid login response');
    }
    useAuthStore.getState().setAuth(data.data.user, data.data.tokens);
    return data.data;
  },

  async register(credentials: RegisterCredentials) {
    const { data } = await api.post<AuthResponse>('/auth/register', credentials);
    if (!data.success || !data.data?.user || !data.data?.tokens) {
      throw new Error('Invalid registration response');
    }
    useAuthStore.getState().setAuth(data.data.user, data.data.tokens);
    return data.data;
  },

  async refreshToken(refreshToken: string) {
    const { data } = await api.post<RefreshResponse>('/auth/refresh', { refreshToken });
    if (!data.success || !data.data?.tokens) {
      throw new Error('Invalid refresh response');
    }
    useAuthStore.getState().setTokens(
      data.data.tokens.accessToken,
      data.data.tokens.refreshToken
    );
    return data.data.tokens;
  },

  async getMe() {
    const { data } = await api.get<MeResponse>('/auth/me');
    if (!data.success || !data.data?.user) {
      throw new Error('Failed to fetch user');
    }
    useAuthStore.getState().setUser(data.data.user);
    return data.data.user;
  },
};
