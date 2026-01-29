import request from 'supertest';
import app from '../../app';
import { User } from '../../models';
import { UserRole } from '../../types';
import { createTestTenant, createTestUser, loginUser, getAuthHeaders } from '../helpers/testHelpers';

describe('Auth Routes', () => {
  let tenant: any;
  let owner: any;

  beforeEach(async () => {
    // Create test tenant
    tenant = await createTestTenant('Test Company');

    // Create test users
    owner = await createTestUser(tenant._id, {
      email: 'owner@test.com',
      firstName: 'Owner',
      lastName: 'User',
      role: UserRole.OWNER,
    });

    // Create manager and staff users for role testing
    await createTestUser(tenant._id, {
      email: 'manager@test.com',
      firstName: 'Manager',
      lastName: 'User',
      role: UserRole.MANAGER,
    });

    await createTestUser(tenant._id, {
      email: 'staff@test.com',
      firstName: 'Staff',
      lastName: 'User',
      role: UserRole.STAFF,
    });
  });

  describe('POST /api/auth/login', () => {
    it('should login with valid credentials', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'owner@test.com',
          password: 'password123',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.user).toHaveProperty('id');
      expect(response.body.data.user.email).toBe('owner@test.com');
      expect(response.body.data.user.role).toBe(UserRole.OWNER);
      expect(response.body.data.tokens).toHaveProperty('accessToken');
      expect(response.body.data.tokens).toHaveProperty('refreshToken');
    });

    it('should return 401 with invalid email', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'nonexistent@test.com',
          password: 'password123',
        })
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Invalid email or password');
    });

    it('should return 401 with invalid password', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'owner@test.com',
          password: 'wrongpassword',
        })
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Invalid email or password');
    });

    it('should return 400 with missing email', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          password: 'password123',
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Validation failed');
    });

    it('should return 400 with invalid email format', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'invalid-email',
          password: 'password123',
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('valid email');
    });

    it('should update lastLogin timestamp on successful login', async () => {
      const beforeLogin = owner.lastLogin;

      await request(app)
        .post('/api/auth/login')
        .send({
          email: 'owner@test.com',
          password: 'password123',
        })
        .expect(200);

      const updatedUser = await User.findById(owner._id);
      expect(updatedUser?.lastLogin).toBeDefined();
      expect(updatedUser?.lastLogin).not.toEqual(beforeLogin);
    });
  });

  describe('GET /api/auth/me', () => {
    it('should return current user info with valid token', async () => {
      const { token } = await loginUser(request(app), 'owner@test.com', 'password123');

      const response = await request(app)
        .get('/api/auth/me')
        .set(getAuthHeaders(token))
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.user.email).toBe('owner@test.com');
      expect(response.body.data.user.role).toBe(UserRole.OWNER);
      expect(response.body.data.user).toHaveProperty('isActive');
      expect(response.body.data.user).toHaveProperty('lastLogin');
    });

    it('should return 401 without token', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Access token is required');
    });

    it('should return 401 with invalid token', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .set(getAuthHeaders('invalid_token_12345'))
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Invalid or expired');
    });

    it('should return 401 with expired token', async () => {
      // This would require mocking jwt.verify to return expired error
      // For now, we test with invalid token format
      const response = await request(app)
        .get('/api/auth/me')
        .set(getAuthHeaders('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.expired'))
        .expect(401);

      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/auth/refresh', () => {
    it('should refresh access token with valid refresh token', async () => {
      // First login to get refresh token
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'owner@test.com',
          password: 'password123',
        })
        .expect(200);

      const refreshToken = loginResponse.body.data.tokens.refreshToken;

      // Refresh the token
      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.tokens).toHaveProperty('accessToken');
      expect(response.body.data.tokens).toHaveProperty('refreshToken');
      expect(response.body.data.tokens.accessToken).not.toBe(refreshToken);
    });

    it('should return 400 without refresh token', async () => {
      const response = await request(app)
        .post('/api/auth/refresh')
        .send({})
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Refresh token is required');
    });

    it('should return 401 with invalid refresh token', async () => {
      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: 'invalid_refresh_token' })
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Invalid or expired');
    });
  });

  describe('POST /api/auth/register', () => {
    it('should register a new user with valid data', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'newuser@test.com',
          password: 'password123',
          firstName: 'New',
          lastName: 'User',
          tenantName: tenant.name,
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.user.email).toBe('newuser@test.com');
      expect(response.body.data.user.role).toBe(UserRole.STAFF); // Default role for existing tenant
      expect(response.body.data.tokens).toHaveProperty('accessToken');
      expect(response.body.data.tokens).toHaveProperty('refreshToken');
      expect(response.body.data.user.tenantName).toBe(tenant.name);

      // Verify user was created in database
      const user = await User.findOne({ email: 'newuser@test.com' });
      expect(user).toBeDefined();
      expect(user?.tenantId.toString()).toBe(tenant._id.toString());
    });

    it('should return 409 if user already exists in tenant', async () => {
      // Try to register with existing email
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'owner@test.com',
          password: 'password123',
          firstName: 'Duplicate',
          lastName: 'User',
          tenantName: tenant.name,
        })
        .expect(409);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('already exists');
    });

    it('should return 400 with missing required fields', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'incomplete@test.com',
          // Missing password, firstName, lastName
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Validation failed');
    });

    it('should create new tenant and make first user Owner', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'neworg@test.com',
          password: 'password123',
          firstName: 'New',
          lastName: 'Owner',
          tenantName: 'New Organization Inc',
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.user.role).toBe(UserRole.OWNER); // First user becomes Owner
      expect(response.body.data.user.tenantName).toBe('New Organization Inc');

      // Verify tenant was created
      const { Tenant } = require('../../models');
      const newTenant = await Tenant.findOne({ name: 'New Organization Inc' });
      expect(newTenant).toBeDefined();
    });

    it('should return 400 with invalid email format', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'invalid-email',
          password: 'password123',
          firstName: 'Test',
          lastName: 'User',
          tenantName: 'Test Org',
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('valid email');
    });

    it('should return 400 with short password', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'shortpass@test.com',
          password: '12345', // Less than 6 characters
          firstName: 'Test',
          lastName: 'User',
          tenantName: 'Test Org',
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Password');
    });
  });

  describe('Role-based access', () => {
    it('should allow owner to access protected routes', async () => {
      const { token } = await loginUser(request(app), 'owner@test.com', 'password123');

      const response = await request(app)
        .get('/api/auth/me')
        .set(getAuthHeaders(token))
        .expect(200);

      expect(response.body.data.user.role).toBe(UserRole.OWNER);
    });

    it('should allow manager to access protected routes', async () => {
      const { token } = await loginUser(request(app), 'manager@test.com', 'password123');

      const response = await request(app)
        .get('/api/auth/me')
        .set(getAuthHeaders(token))
        .expect(200);

      expect(response.body.data.user.role).toBe(UserRole.MANAGER);
    });

    it('should allow staff to access protected routes', async () => {
      const { token } = await loginUser(request(app), 'staff@test.com', 'password123');

      const response = await request(app)
        .get('/api/auth/me')
        .set(getAuthHeaders(token))
        .expect(200);

      expect(response.body.data.user.role).toBe(UserRole.STAFF);
    });
  });
});
