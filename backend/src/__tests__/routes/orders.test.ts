import request from 'supertest';
import app from '../../app';
import { Order, Product } from '../../models';
import { OrderStatus, UserRole } from '../../types';
import {
  createTestTenant,
  createTestUser,
  loginUser,
  getAuthHeaders,
} from '../helpers/testHelpers';

describe('Order Routes', () => {
  let tenant: any;
  let product: any;
  let ownerToken: string;
  let staffToken: string;
  let ownerId: string;
  let staffId: string;

  beforeEach(async () => {
    tenant = await createTestTenant('Test Company');

    const owner = await createTestUser(tenant._id, {
      email: 'owner@test.com',
      role: UserRole.OWNER,
    });

    const staff = await createTestUser(tenant._id, {
      email: 'staff@test.com',
      role: UserRole.STAFF,
    });

    ownerId = owner._id.toString();
    staffId = staff._id.toString();

    const ownerLogin = await loginUser(request(app), 'owner@test.com', 'password123');
    const staffLogin = await loginUser(request(app), 'staff@test.com', 'password123');

    ownerToken = ownerLogin.token;
    staffToken = staffLogin.token;

    // Create test product with stock
    product = await Product.create({
      tenantId: tenant._id,
      name: 'Order Test Product',
      variants: [
        {
          sku: 'ORDER-SKU-1',
          attributes: { size: 'M' },
          stock: 100,
          price: 29.99,
        },
        {
          sku: 'ORDER-SKU-2',
          attributes: { size: 'L' },
          stock: 50,
          price: 34.99,
        },
      ],
    });
  });

  describe('POST /api/orders', () => {
    it('should create order and deduct stock', async () => {
      const initialStock = product.variants[0].stock;

      const response = await request(app)
        .post('/api/orders')
        .set(getAuthHeaders(staffToken))
        .send({
          items: [
            {
              productId: product._id.toString(),
              variantSku: 'ORDER-SKU-1',
              quantity: 10,
              price: 29.99,
            },
          ],
          notes: 'Test order',
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.order.status).toBe(OrderStatus.PENDING);
      expect(response.body.data.order.items).toHaveLength(1);
      expect(response.body.data.stockMovements).toHaveLength(1);

      // Verify stock was deducted
      const updatedProduct = await Product.findById(product._id);
      const variant = updatedProduct?.variants.find((v: any) => v.sku === 'ORDER-SKU-1');
      expect(variant?.stock).toBe(initialStock - 10);
    });

    it('should reject order with insufficient stock', async () => {
      const response = await request(app)
        .post('/api/orders')
        .set(getAuthHeaders(staffToken))
        .send({
          items: [
            {
              productId: product._id.toString(),
              variantSku: 'ORDER-SKU-1',
              quantity: 200, // More than available (100)
              price: 29.99,
            },
          ],
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Insufficient stock');
    });

    it('should reject order with invalid product', async () => {
      const fakeProductId = '507f1f77bcf86cd799439011';
      const response = await request(app)
        .post('/api/orders')
        .set(getAuthHeaders(staffToken))
        .send({
          items: [
            {
              productId: fakeProductId,
              variantSku: 'ORDER-SKU-1',
              quantity: 10,
              price: 29.99,
            },
          ],
        })
        .expect(404);

      expect(response.body.success).toBe(false);
    });

    it('should reject order with invalid variant', async () => {
      const response = await request(app)
        .post('/api/orders')
        .set(getAuthHeaders(staffToken))
        .send({
          items: [
            {
              productId: product._id.toString(),
              variantSku: 'INVALID-SKU',
              quantity: 10,
              price: 29.99,
            },
          ],
        })
        .expect(404);

      expect(response.body.success).toBe(false);
    });

    it('should create order with multiple items', async () => {
      const response = await request(app)
        .post('/api/orders')
        .set(getAuthHeaders(staffToken))
        .send({
          items: [
            {
              productId: product._id.toString(),
              variantSku: 'ORDER-SKU-1',
              quantity: 5,
              price: 29.99,
            },
            {
              productId: product._id.toString(),
              variantSku: 'ORDER-SKU-2',
              quantity: 3,
              price: 34.99,
            },
          ],
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.order.items).toHaveLength(2);
      expect(response.body.data.stockMovements).toHaveLength(2);
    });
  });

  describe('GET /api/orders', () => {
    beforeEach(async () => {
      await Order.create({
        tenantId: tenant._id,
        userId: ownerId,
        status: OrderStatus.PENDING,
        items: [
          {
            productId: product._id,
            variantSku: 'ORDER-SKU-1',
            quantity: 5,
            price: 29.99,
          },
        ],
        totalAmount: 149.95,
      });

      await Order.create({
        tenantId: tenant._id,
        userId: staffId,
        status: OrderStatus.PROCESSING,
        items: [
          {
            productId: product._id,
            variantSku: 'ORDER-SKU-2',
            quantity: 3,
            price: 34.99,
          },
        ],
        totalAmount: 104.97,
      });
    });

    it('should get orders list', async () => {
      const response = await request(app)
        .get('/api/orders')
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.orders.length).toBeGreaterThanOrEqual(2);
      expect(response.body.data.pagination).toBeDefined();
    });

    it('should filter by status', async () => {
      const response = await request(app)
        .get(`/api/orders?status=${OrderStatus.PENDING}`)
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.data.orders.every((o: any) => o.status === OrderStatus.PENDING)).toBe(true);
    });

    it('should filter by userId', async () => {
      const response = await request(app)
        .get(`/api/orders?userId=${staffId}`)
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.data.orders.every((o: any) => o.userId._id === staffId)).toBe(true);
    });
  });

  describe('GET /api/orders/:id', () => {
    let order: any;

    beforeEach(async () => {
      order = await Order.create({
        tenantId: tenant._id,
        userId: ownerId,
        status: OrderStatus.PENDING,
        items: [
          {
            productId: product._id,
            variantSku: 'ORDER-SKU-1',
            quantity: 5,
            price: 29.99,
          },
        ],
        totalAmount: 149.95,
      });
    });

    it('should get single order', async () => {
      const response = await request(app)
        .get(`/api/orders/${order._id}`)
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.order.status).toBe(OrderStatus.PENDING);
    });

    it('should return 404 for non-existent order', async () => {
      const fakeId = '507f1f77bcf86cd799439011';
      const response = await request(app)
        .get(`/api/orders/${fakeId}`)
        .set(getAuthHeaders(ownerToken))
        .expect(404);

      expect(response.body.success).toBe(false);
    });
  });

  describe('PUT /api/orders/:id/status', () => {
    let order: any;

    beforeEach(async () => {
      order = await Order.create({
        tenantId: tenant._id,
        userId: ownerId,
        status: OrderStatus.PENDING,
        items: [
          {
            productId: product._id,
            variantSku: 'ORDER-SKU-1',
            quantity: 5,
            price: 29.99,
          },
        ],
        totalAmount: 149.95,
      });
    });

    it('should update status from Pending to Processing', async () => {
      const response = await request(app)
        .put(`/api/orders/${order._id}/status`)
        .set(getAuthHeaders(ownerToken))
        .send({
          status: OrderStatus.PROCESSING,
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.order.status).toBe(OrderStatus.PROCESSING);
    });

    it('should reject invalid status transition', async () => {
      const response = await request(app)
        .put(`/api/orders/${order._id}/status`)
        .set(getAuthHeaders(ownerToken))
        .send({
          status: OrderStatus.COMPLETED, // Cannot go directly from Pending to Completed
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/orders/:id/cancel', () => {
    let order: any;

    beforeEach(async () => {
      // Create order that deducts stock
      order = await Order.create({
        tenantId: tenant._id,
        userId: ownerId,
        status: OrderStatus.PENDING,
        items: [
          {
            productId: product._id,
            variantSku: 'ORDER-SKU-1',
            quantity: 10,
            price: 29.99,
          },
        ],
        totalAmount: 299.9,
      });

      // Manually deduct stock (simulating order creation)
      const updatedProduct = await Product.findById(product._id);
      const variant = updatedProduct?.variants.find((v: any) => v.sku === 'ORDER-SKU-1');
      if (variant) {
        variant.stock -= 10;
        await updatedProduct?.save();
      }
    });

    it('should cancel order and restore stock', async () => {
      const productBefore = await Product.findById(product._id);
      const stockBefore = productBefore?.variants.find((v: any) => v.sku === 'ORDER-SKU-1')?.stock || 0;

      const response = await request(app)
        .post(`/api/orders/${order._id}/cancel`)
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.order.status).toBe(OrderStatus.CANCELLED);
      expect(response.body.data.stockMovements).toHaveLength(1);

      // Verify stock was restored
      const productAfter = await Product.findById(product._id);
      const stockAfter = productAfter?.variants.find((v: any) => v.sku === 'ORDER-SKU-1')?.stock || 0;
      expect(stockAfter).toBe(stockBefore + 10);
    });

    it('should prevent cancelling Completed orders', async () => {
      order.status = OrderStatus.COMPLETED;
      await order.save();

      const response = await request(app)
        .post(`/api/orders/${order._id}/cancel`)
        .set(getAuthHeaders(ownerToken))
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('PUT /api/orders/:id', () => {
    let order: any;

    beforeEach(async () => {
      // Create order with stock deduction
      order = await Order.create({
        tenantId: tenant._id,
        userId: ownerId,
        status: OrderStatus.PENDING,
        items: [
          {
            productId: product._id,
            variantSku: 'ORDER-SKU-1',
            quantity: 5,
            price: 29.99,
          },
        ],
        totalAmount: 149.95,
      });

      // Manually deduct stock
      const updatedProduct = await Product.findById(product._id);
      const variant = updatedProduct?.variants.find((v: any) => v.sku === 'ORDER-SKU-1');
      if (variant) {
        variant.stock -= 5;
        await updatedProduct?.save();
      }
    });

    it('should update Pending order', async () => {
      const response = await request(app)
        .put(`/api/orders/${order._id}`)
        .set(getAuthHeaders(ownerToken))
        .send({
          items: [
            {
              productId: product._id.toString(),
              variantSku: 'ORDER-SKU-1',
              quantity: 3, // Reduced quantity
              price: 29.99,
            },
          ],
          notes: 'Updated order',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.order.items[0].quantity).toBe(3);
      expect(response.body.data.order.notes).toBe('Updated order');
    });

    it('should prevent updating non-Pending order', async () => {
      order.status = OrderStatus.PROCESSING;
      await order.save();

      const response = await request(app)
        .put(`/api/orders/${order._id}`)
        .set(getAuthHeaders(ownerToken))
        .send({
          items: [
            {
              productId: product._id.toString(),
              variantSku: 'ORDER-SKU-1',
              quantity: 3,
              price: 29.99,
            },
          ],
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('DELETE /api/orders/:id', () => {
    let order: any;

    beforeEach(async () => {
      order = await Order.create({
        tenantId: tenant._id,
        userId: ownerId,
        status: OrderStatus.CANCELLED,
        items: [
          {
            productId: product._id,
            variantSku: 'ORDER-SKU-1',
            quantity: 5,
            price: 29.99,
          },
        ],
        totalAmount: 149.95,
      });
    });

    it('should delete Cancelled order', async () => {
      const response = await request(app)
        .delete(`/api/orders/${order._id}`)
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.success).toBe(true);

      const deleted = await Order.findById(order._id);
      expect(deleted).toBeNull();
    });

    it('should prevent deleting non-Cancelled order', async () => {
      order.status = OrderStatus.PENDING;
      await order.save();

      const response = await request(app)
        .delete(`/api/orders/${order._id}`)
        .set(getAuthHeaders(ownerToken))
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('Concurrent Order Handling', () => {
    it('should handle concurrent orders for same variant', async () => {
      const initialStock = product.variants[0].stock;
      const orderQuantity = 10;
      const concurrentOrders = 5;

      // Create multiple orders simultaneously
      const orderPromises = Array.from({ length: concurrentOrders }, () =>
        request(app)
          .post('/api/orders')
          .set(getAuthHeaders(staffToken))
          .send({
            items: [
              {
                productId: product._id.toString(),
                variantSku: 'ORDER-SKU-1',
                quantity: orderQuantity,
                price: 29.99,
              },
            ],
          })
      );

      const results = await Promise.allSettled(orderPromises);

      // Count successful orders
      const successful = results.filter(
        (r) => r.status === 'fulfilled' && r.value.status === 201
      ).length;

      // Verify final stock
      const finalProduct = await Product.findById(product._id);
      const finalStock = finalProduct?.variants.find((v: any) => v.sku === 'ORDER-SKU-1')?.stock || 0;

      // Stock should be correctly deducted: initialStock - (successful * orderQuantity)
      // Verify stock is never negative and matches expected deduction
      expect(finalStock).toBe(initialStock - successful * orderQuantity);
      expect(finalStock).toBeGreaterThanOrEqual(0);
      expect(successful).toBeGreaterThan(0); // At least some orders should succeed
    });

    it('should prevent overselling with concurrent orders', async () => {
      const initialStock = product.variants[0].stock;
      const orderQuantity = initialStock + 10; // More than available
      const concurrentOrders = 3;

      // Create multiple orders that exceed available stock
      const orderPromises = Array.from({ length: concurrentOrders }, () =>
        request(app)
          .post('/api/orders')
          .set(getAuthHeaders(staffToken))
          .send({
            items: [
              {
                productId: product._id.toString(),
                variantSku: 'ORDER-SKU-1',
                quantity: orderQuantity,
                price: 29.99,
              },
            ],
          })
      );

      const results = await Promise.allSettled(orderPromises);

      // Count successful and failed orders
      const successful = results.filter(
        (r) => r.status === 'fulfilled' && r.value.status === 201
      ).length;
      const failed = results.filter(
        (r) => r.status === 'fulfilled' && r.value.status === 400
      ).length;

      // Verify final stock - should not go negative
      const finalProduct = await Product.findById(product._id);
      const finalStock = finalProduct?.variants.find((v: any) => v.sku === 'ORDER-SKU-1')?.stock || 0;

      expect(finalStock).toBeGreaterThanOrEqual(0);
      expect(successful).toBe(0); // None should succeed (insufficient stock)
      expect(failed).toBe(concurrentOrders); // All should fail
    });
  });
});
