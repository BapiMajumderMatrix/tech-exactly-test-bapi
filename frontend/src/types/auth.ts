export type UserRole = 'Owner' | 'Manager' | 'Staff';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  tenantId: string;
  tenantName?: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterCredentials {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  tenantName: string;
  role?: UserRole;
}

export interface AuthResponse {
  success: boolean;
  data: {
    user: User;
    tokens: AuthTokens;
  };
}

export interface RefreshResponse {
  success: boolean;
  data: {
    tokens: AuthTokens;
  };
}

export interface MeResponse {
  success: boolean;
  data: {
    user: User;
  };
}
