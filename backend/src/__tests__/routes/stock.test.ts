import request from 'supertest';
import app from '../../app';
import { Product, StockMovement } from '../../models';
import { UserRole, StockMovementType } from '../../types';
import {
  createTestTenant,
  createTestUser,
  loginUser,
  getAuthHeaders,
} from '../helpers/testHelpers';

describe('Stock Movement Routes', () => {
  let tenant: any;
  let product: any;
  let ownerToken: string;
  let staffToken: string;

  beforeEach(async () => {
    // Create test tenant
    tenant = await createTestTenant('Test Company');

    // Create test users
    await createTestUser(tenant._id, {
      email: 'owner@test.com',
      role: UserRole.OWNER,
    });

    await createTestUser(tenant._id, {
      email: 'staff@test.com',
      role: UserRole.STAFF,
    });

    // Login users
    const ownerLogin = await loginUser(request(app), 'owner@test.com', 'password123');
    const staffLogin = await loginUser(request(app), 'staff@test.com', 'password123');

    ownerToken = ownerLogin.token;
    staffToken = staffLogin.token;

    // Create test product
    product = await Product.create({
      tenantId: tenant._id,
      name: 'Stock Test Product',
      variants: [
        {
          sku: 'STOCK-SKU-1',
          attributes: { size: 'M' },
          stock: 50,
          price: 19.99,
        },
      ],
    });
  });

  describe('POST /api/products/:id/variants/:sku/stock/movements', () => {
    it('should record purchase movement (increase stock)', async () => {
      const response = await request(app)
        .post(`/api/products/${product._id}/variants/STOCK-SKU-1/stock/movements`)
        .set(getAuthHeaders(ownerToken))
        .send({
          type: StockMovementType.PURCHASE,
          quantity: 10,
          reason: 'Stock purchase',
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.movement.type).toBe(StockMovementType.PURCHASE);
      expect(response.body.data.movement.quantity).toBe(10);

      // Verify stock was updated
      const updated = await Product.findById(product._id);
      const variant = updated?.variants.find((v: any) => v.sku === 'STOCK-SKU-1');
      expect(variant?.stock).toBe(60); // 50 + 10
    });

    it('should record sale movement (decrease stock)', async () => {
      const response = await request(app)
        .post(`/api/products/${product._id}/variants/STOCK-SKU-1/stock/movements`)
        .set(getAuthHeaders(ownerToken))
        .send({
          type: StockMovementType.SALE,
          quantity: -5,
          reason: 'Sale',
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.movement.type).toBe(StockMovementType.SALE);

      // Verify stock was updated
      const updated = await Product.findById(product._id);
      const variant = updated?.variants.find((v: any) => v.sku === 'STOCK-SKU-1');
      expect(variant?.stock).toBe(45); // 50 - 5
    });

    it('should prevent negative stock', async () => {
      const response = await request(app)
        .post(`/api/products/${product._id}/variants/STOCK-SKU-1/stock/movements`)
        .set(getAuthHeaders(ownerToken))
        .send({
          type: StockMovementType.SALE,
          quantity: -100, // More than available
          reason: 'Sale',
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Insufficient stock');

      // Verify stock was NOT updated
      const updated = await Product.findById(product._id);
      const variant = updated?.variants.find((v: any) => v.sku === 'STOCK-SKU-1');
      expect(variant?.stock).toBe(50); // Unchanged
    });

    it('should record return movement', async () => {
      const response = await request(app)
        .post(`/api/products/${product._id}/variants/STOCK-SKU-1/stock/movements`)
        .set(getAuthHeaders(ownerToken))
        .send({
          type: StockMovementType.RETURN,
          quantity: 5,
          reason: 'Customer return',
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.movement.type).toBe(StockMovementType.RETURN);
    });

    it('should record adjustment movement', async () => {
      const response = await request(app)
        .post(`/api/products/${product._id}/variants/STOCK-SKU-1/stock/movements`)
        .set(getAuthHeaders(ownerToken))
        .send({
          type: StockMovementType.ADJUSTMENT,
          quantity: -10,
          reason: 'Stock count correction',
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.movement.type).toBe(StockMovementType.ADJUSTMENT);
    });

    it('should require Owner or Manager role', async () => {
      const response = await request(app)
        .post(`/api/products/${product._id}/variants/STOCK-SKU-1/stock/movements`)
        .set(getAuthHeaders(staffToken))
        .send({
          type: StockMovementType.PURCHASE,
          quantity: 10,
        })
        .expect(403);

      expect(response.body.success).toBe(false);
    });

    it('should create StockMovement record', async () => {
      await request(app)
        .post(`/api/products/${product._id}/variants/STOCK-SKU-1/stock/movements`)
        .set(getAuthHeaders(ownerToken))
        .send({
          type: StockMovementType.PURCHASE,
          quantity: 10,
          reason: 'Test movement',
        })
        .expect(201);

      const movements = await StockMovement.find({
        tenantId: tenant._id,
        productId: product._id,
        variantSku: 'STOCK-SKU-1',
      });

      expect(movements).toHaveLength(1);
      expect(movements[0].type).toBe(StockMovementType.PURCHASE);
      expect(movements[0].quantity).toBe(10);
      expect(movements[0].reason).toBe('Test movement');
    });
  });

  describe('GET /api/products/:id/variants/:sku/stock/movements', () => {
    beforeEach(async () => {
      // Create some stock movements
      await StockMovement.create([
        {
          tenantId: tenant._id,
          productId: product._id,
          variantSku: 'STOCK-SKU-1',
          type: StockMovementType.PURCHASE,
          quantity: 10,
          previousStock: 50,
          newStock: 60,
          reason: 'Purchase 1',
        },
        {
          tenantId: tenant._id,
          productId: product._id,
          variantSku: 'STOCK-SKU-1',
          type: StockMovementType.SALE,
          quantity: -5,
          previousStock: 60,
          newStock: 55,
          reason: 'Sale 1',
        },
      ]);
    });

    it('should get stock movement history', async () => {
      const response = await request(app)
        .get(`/api/products/${product._id}/variants/STOCK-SKU-1/stock/movements`)
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.movements).toHaveLength(2);
      expect(response.body.data.pagination).toBeDefined();
    });

    it('should support pagination', async () => {
      const response = await request(app)
        .get(`/api/products/${product._id}/variants/STOCK-SKU-1/stock/movements?page=1&limit=1`)
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.data.movements).toHaveLength(1);
    });

    it('should filter by movement type', async () => {
      const response = await request(app)
        .get(`/api/products/${product._id}/variants/STOCK-SKU-1/stock/movements?type=${StockMovementType.PURCHASE}`)
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.data.movements).toHaveLength(1);
      expect(response.body.data.movements[0].type).toBe(StockMovementType.PURCHASE);
    });
  });

  describe('GET /api/products/:id/variants/:sku/stock', () => {
    it('should get variant stock level', async () => {
      const response = await request(app)
        .get(`/api/products/${product._id}/variants/STOCK-SKU-1/stock`)
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.stock).toBe(50);
      expect(response.body.data.variantSku).toBe('STOCK-SKU-1');
    });

    it('should return 404 for non-existent variant', async () => {
      const response = await request(app)
        .get(`/api/products/${product._id}/variants/NONEXISTENT-SKU/stock`)
        .set(getAuthHeaders(ownerToken))
        .expect(404);

      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/products/:id/variants/:sku/stock/adjust', () => {
    it('should adjust stock to specific value', async () => {
      const response = await request(app)
        .post(`/api/products/${product._id}/variants/STOCK-SKU-1/stock/adjust`)
        .set(getAuthHeaders(ownerToken))
        .send({
          newStock: 100,
          reason: 'Physical count adjustment',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.movement.type).toBe(StockMovementType.ADJUSTMENT);

      // Verify stock was adjusted
      const updated = await Product.findById(product._id);
      const variant = updated?.variants.find((v: any) => v.sku === 'STOCK-SKU-1');
      expect(variant?.stock).toBe(100);
    });

    it('should create adjustment movement record', async () => {
      await request(app)
        .post(`/api/products/${product._id}/variants/STOCK-SKU-1/stock/adjust`)
        .set(getAuthHeaders(ownerToken))
        .send({
          newStock: 75,
          reason: 'Adjustment',
        })
        .expect(200);

      const movements = await StockMovement.find({
        tenantId: tenant._id,
        productId: product._id,
        variantSku: 'STOCK-SKU-1',
        type: StockMovementType.ADJUSTMENT,
      });

      expect(movements.length).toBeGreaterThan(0);
    });

    it('should require Owner or Manager role', async () => {
      const response = await request(app)
        .post(`/api/products/${product._id}/variants/STOCK-SKU-1/stock/adjust`)
        .set(getAuthHeaders(staffToken))
        .send({
          newStock: 100,
        })
        .expect(403);

      expect(response.body.success).toBe(false);
    });
  });
});
