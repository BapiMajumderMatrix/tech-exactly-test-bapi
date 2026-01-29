import { User, Tenant } from '../../models';
import { UserRole } from '../../types';
import mongoose from 'mongoose';

/**
 * Create a test tenant
 */
export const createTestTenant = async (name: string = 'Test Tenant') => {
  return await Tenant.create({
    name,
    settings: {
      currency: 'USD',
      timezone: 'UTC',
      lowStockThreshold: 10,
    },
  });
};

/**
 * Create a test user
 */
export const createTestUser = async (
  tenantId: mongoose.Types.ObjectId,
  overrides: {
    email?: string;
    password?: string;
    firstName?: string;
    lastName?: string;
    role?: UserRole;
  } = {}
) => {
  const defaults = {
    email: `test${Date.now()}@example.com`,
    password: 'password123',
    firstName: 'Test',
    lastName: 'User',
    role: UserRole.STAFF,
  };

  return await User.create({
    tenantId,
    ...defaults,
    ...overrides,
  });
};

/**
 * Login and get token
 */
export const loginUser = async (
  request: any,
  email: string,
  password: string
): Promise<{ token: string; user: any }> => {
  const response = await request
    .post('/api/auth/login')
    .send({ email, password })
    .expect(200);

  return {
    token: response.body.data.tokens.accessToken,
    user: response.body.data.user,
  };
};

/**
 * Create authenticated request headers
 */
export const getAuthHeaders = (token: string) => {
  return {
    Authorization: `Bearer ${token}`,
  };
};
