import request from 'supertest';
import app from '../../app';
import { Product } from '../../models';
import { UserRole } from '../../types';
import {
  createTestTenant,
  createTestUser,
  loginUser,
  getAuthHeaders,
} from '../helpers/testHelpers';

describe('Product Routes', () => {
  let tenant: any;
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
      email: 'manager@test.com',
      role: UserRole.MANAGER,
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
  });

  describe('POST /api/products', () => {
    it('should create product with valid data', async () => {
      const response = await request(app)
        .post('/api/products')
        .set(getAuthHeaders(ownerToken))
        .send({
          name: 'Test Product',
          description: 'Test description',
          category: 'Test Category',
          variants: [
            {
              sku: 'TEST-SKU-1',
              attributes: { size: 'M', color: 'Red' },
              stock: 50,
              price: 19.99,
              cost: 10.0,
            },
          ],
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.product.name).toBe('Test Product');
      expect(response.body.data.product.variants).toHaveLength(1);
    });

    it('should create product with multiple variants', async () => {
      const response = await request(app)
        .post('/api/products')
        .set(getAuthHeaders(ownerToken))
        .send({
          name: 'Multi Variant Product',
          variants: [
            {
              sku: 'MV-SKU-1',
              attributes: { size: 'S' },
              stock: 10,
              price: 15.99,
            },
            {
              sku: 'MV-SKU-2',
              attributes: { size: 'M' },
              stock: 20,
              price: 15.99,
            },
          ],
        })
        .expect(201);

      expect(response.body.data.product.variants).toHaveLength(2);
    });

    it('should reject duplicate SKU within product', async () => {
      const response = await request(app)
        .post('/api/products')
        .set(getAuthHeaders(ownerToken))
        .send({
          name: 'Duplicate SKU Product',
          variants: [
            {
              sku: 'DUP-SKU',
              attributes: { size: 'S' },
              stock: 10,
              price: 15.99,
            },
            {
              sku: 'DUP-SKU', // Duplicate
              attributes: { size: 'M' },
              stock: 20,
              price: 15.99,
            },
          ],
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Duplicate SKU');
    });

    it('should reject missing required fields', async () => {
      const response = await request(app)
        .post('/api/products')
        .set(getAuthHeaders(ownerToken))
        .send({
          name: 'Incomplete Product',
          // Missing variants
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('should reject if SKU exists in another product', async () => {
      // Create first product
      await request(app)
        .post('/api/products')
        .set(getAuthHeaders(ownerToken))
        .send({
          name: 'First Product',
          variants: [
            {
              sku: 'SHARED-SKU',
              attributes: { size: 'S' },
              stock: 10,
              price: 15.99,
            },
          ],
        })
        .expect(201);

      // Try to create second product with same SKU
      const response = await request(app)
        .post('/api/products')
        .set(getAuthHeaders(ownerToken))
        .send({
          name: 'Second Product',
          variants: [
            {
              sku: 'SHARED-SKU', // Same SKU
              attributes: { size: 'M' },
              stock: 20,
              price: 15.99,
            },
          ],
        })
        .expect(409);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('SHARED-SKU');
    });

    it('should require Owner or Manager role', async () => {
      const response = await request(app)
        .post('/api/products')
        .set(getAuthHeaders(staffToken))
        .send({
          name: 'Test Product',
          variants: [
            {
              sku: 'TEST-SKU',
              attributes: { size: 'M' },
              stock: 10,
              price: 15.99,
            },
          ],
        })
        .expect(403);

      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/products', () => {
    beforeEach(async () => {
      // Create test products
      await Product.create({
        tenantId: tenant._id,
        name: 'Product 1',
        category: 'Category A',
        variants: [
          {
            sku: 'P1-SKU-1',
            attributes: { size: 'S' },
            stock: 10,
            price: 15.99,
          },
        ],
      });

      await Product.create({
        tenantId: tenant._id,
        name: 'Product 2',
        category: 'Category B',
        variants: [
          {
            sku: 'P2-SKU-1',
            attributes: { size: 'M' },
            stock: 20,
            price: 25.99,
          },
        ],
      });
    });

    it('should get products list', async () => {
      const response = await request(app)
        .get('/api/products')
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.products).toHaveLength(2);
      expect(response.body.data.pagination).toBeDefined();
    });

    it('should support pagination', async () => {
      const response = await request(app)
        .get('/api/products?page=1&limit=1')
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.data.products).toHaveLength(1);
      expect(response.body.data.pagination.page).toBe(1);
      expect(response.body.data.pagination.limit).toBe(1);
    });

    it('should filter by category', async () => {
      const response = await request(app)
        .get('/api/products?category=Category A')
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.data.products).toHaveLength(1);
      expect(response.body.data.products[0].category).toBe('Category A');
    });

    it('should search by name', async () => {
      const response = await request(app)
        .get('/api/products?search=Product 1')
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.data.products).toHaveLength(1);
      expect(response.body.data.products[0].name).toBe('Product 1');
    });

    it('should enforce tenant isolation', async () => {
      // Create another tenant and product
      const otherTenant = await createTestTenant('Other Company');
      await createTestUser(otherTenant._id, {
        email: 'other@test.com',
        role: UserRole.OWNER,
      });

      await Product.create({
        tenantId: otherTenant._id,
        name: 'Other Product',
        variants: [
          {
            sku: 'OTHER-SKU',
            attributes: {},
            stock: 10,
            price: 15.99,
          },
        ],
      });

      // Original tenant should not see other tenant's product
      const response = await request(app)
        .get('/api/products')
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.data.products).toHaveLength(2);
      expect(response.body.data.products.every((p: any) => p.name !== 'Other Product')).toBe(true);
    });
  });

  describe('GET /api/products/:id', () => {
    let product: any;

    beforeEach(async () => {
      product = await Product.create({
        tenantId: tenant._id,
        name: 'Single Product',
        variants: [
          {
            sku: 'SINGLE-SKU',
            attributes: { size: 'L' },
            stock: 30,
            price: 35.99,
          },
        ],
      });
    });

    it('should get single product', async () => {
      const response = await request(app)
        .get(`/api/products/${product._id}`)
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.product.name).toBe('Single Product');
      expect(response.body.data.product.variants).toHaveLength(1);
    });

    it('should return 404 for non-existent product', async () => {
      const fakeId = '507f1f77bcf86cd799439011';
      const response = await request(app)
        .get(`/api/products/${fakeId}`)
        .set(getAuthHeaders(ownerToken))
        .expect(404);

      expect(response.body.success).toBe(false);
    });

    it('should enforce tenant isolation', async () => {
      const otherTenant = await createTestTenant('Other Company');
      const otherProduct = await Product.create({
        tenantId: otherTenant._id,
        name: 'Other Product',
        variants: [
          {
            sku: 'OTHER-SKU',
            attributes: {},
            stock: 10,
            price: 15.99,
          },
        ],
      });

      const response = await request(app)
        .get(`/api/products/${otherProduct._id}`)
        .set(getAuthHeaders(ownerToken))
        .expect(404);

      expect(response.body.success).toBe(false);
    });
  });

  describe('PUT /api/products/:id', () => {
    let product: any;

    beforeEach(async () => {
      product = await Product.create({
        tenantId: tenant._id,
        name: 'Updateable Product',
        variants: [
          {
            sku: 'UPDATE-SKU',
            attributes: {},
            stock: 10,
            price: 15.99,
          },
        ],
      });
    });

    it('should update product', async () => {
      const response = await request(app)
        .put(`/api/products/${product._id}`)
        .set(getAuthHeaders(ownerToken))
        .send({
          name: 'Updated Product Name',
          description: 'Updated description',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.product.name).toBe('Updated Product Name');
      expect(response.body.data.product.description).toBe('Updated description');
    });

    it('should require Owner or Manager role', async () => {
      const response = await request(app)
        .put(`/api/products/${product._id}`)
        .set(getAuthHeaders(staffToken))
        .send({ name: 'Updated' })
        .expect(403);

      expect(response.body.success).toBe(false);
    });
  });

  describe('DELETE /api/products/:id', () => {
    let product: any;

    beforeEach(async () => {
      product = await Product.create({
        tenantId: tenant._id,
        name: 'Deletable Product',
        variants: [
          {
            sku: 'DELETE-SKU',
            attributes: {},
            stock: 10,
            price: 15.99,
          },
        ],
      });
    });

    it('should delete product', async () => {
      const response = await request(app)
        .delete(`/api/products/${product._id}`)
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.success).toBe(true);

      // Verify product is deleted
      const deleted = await Product.findById(product._id);
      expect(deleted).toBeNull();
    });

    it('should require Owner or Manager role', async () => {
      const response = await request(app)
        .delete(`/api/products/${product._id}`)
        .set(getAuthHeaders(staffToken))
        .expect(403);

      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/products/:id/variants', () => {
    let product: any;

    beforeEach(async () => {
      product = await Product.create({
        tenantId: tenant._id,
        name: 'Variant Product',
        variants: [
          {
            sku: 'VAR-SKU-1',
            attributes: { size: 'S' },
            stock: 10,
            price: 15.99,
          },
        ],
      });
    });

    it('should add variant to product', async () => {
      const response = await request(app)
        .post(`/api/products/${product._id}/variants`)
        .set(getAuthHeaders(ownerToken))
        .send({
          sku: 'VAR-SKU-2',
          attributes: { size: 'M' },
          stock: 20,
          price: 15.99,
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.product.variants).toHaveLength(2);
    });

    it('should reject duplicate SKU in product', async () => {
      const response = await request(app)
        .post(`/api/products/${product._id}/variants`)
        .set(getAuthHeaders(ownerToken))
        .send({
          sku: 'VAR-SKU-1', // Duplicate
          attributes: { size: 'M' },
          stock: 20,
          price: 15.99,
        })
        .expect(409);

      expect(response.body.success).toBe(false);
    });
  });

  describe('PUT /api/products/:id/variants/:sku', () => {
    let product: any;

    beforeEach(async () => {
      product = await Product.create({
        tenantId: tenant._id,
        name: 'Update Variant Product',
        variants: [
          {
            sku: 'UPDATE-VAR-SKU',
            attributes: { size: 'S' },
            stock: 10,
            price: 15.99,
          },
        ],
      });
    });

    it('should update variant', async () => {
      const response = await request(app)
        .put(`/api/products/${product._id}/variants/UPDATE-VAR-SKU`)
        .set(getAuthHeaders(ownerToken))
        .send({
          price: 19.99,
          cost: 10.0,
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      const variant = response.body.data.product.variants.find(
        (v: any) => v.sku === 'UPDATE-VAR-SKU'
      );
      expect(variant.price).toBe(19.99);
    });
  });

  describe('DELETE /api/products/:id/variants/:sku', () => {
    let product: any;

    beforeEach(async () => {
      product = await Product.create({
        tenantId: tenant._id,
        name: 'Delete Variant Product',
        variants: [
          {
            sku: 'DEL-VAR-SKU-1',
            attributes: { size: 'S' },
            stock: 10,
            price: 15.99,
          },
          {
            sku: 'DEL-VAR-SKU-2',
            attributes: { size: 'M' },
            stock: 20,
            price: 15.99,
          },
        ],
      });
    });

    it('should delete variant', async () => {
      const response = await request(app)
        .delete(`/api/products/${product._id}/variants/DEL-VAR-SKU-1`)
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.product.variants).toHaveLength(1);
    });

    it('should prevent deleting last variant', async () => {
      // Create product with single variant
      const singleVariantProduct = await Product.create({
        tenantId: tenant._id,
        name: 'Single Variant Product',
        variants: [
          {
            sku: 'SINGLE-VAR',
            attributes: {},
            stock: 10,
            price: 15.99,
          },
        ],
      });

      const response = await request(app)
        .delete(`/api/products/${singleVariantProduct._id}/variants/SINGLE-VAR`)
        .set(getAuthHeaders(ownerToken))
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('last variant');
    });
  });
});
