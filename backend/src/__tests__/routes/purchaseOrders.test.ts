import request from 'supertest';
import app from '../../app';
import { PurchaseOrder, Supplier, Product } from '../../models';
import { PurchaseOrderStatus, UserRole } from '../../types';
import {
  createTestTenant,
  createTestUser,
  loginUser,
  getAuthHeaders,
} from '../helpers/testHelpers';

describe('Purchase Order Routes', () => {
  let tenant: any;
  let supplier: any;
  let product: any;
  let ownerToken: string;
  let staffToken: string;

  beforeEach(async () => {
    tenant = await createTestTenant('Test Company');

    await createTestUser(tenant._id, {
      email: 'owner@test.com',
      role: UserRole.OWNER,
    });

    await createTestUser(tenant._id, {
      email: 'staff@test.com',
      role: UserRole.STAFF,
    });

    const ownerLogin = await loginUser(request(app), 'owner@test.com', 'password123');
    const staffLogin = await loginUser(request(app), 'staff@test.com', 'password123');

    ownerToken = ownerLogin.token;
    staffToken = staffLogin.token;

    // Create test supplier
    supplier = await Supplier.create({
      tenantId: tenant._id,
      name: 'Test Supplier',
    });

    // Create test product
    product = await Product.create({
      tenantId: tenant._id,
      name: 'PO Test Product',
      variants: [
        {
          sku: 'PO-SKU-1',
          attributes: { size: 'M' },
          stock: 50,
          price: 19.99,
        },
      ],
    });
  });

  describe('POST /api/purchase-orders', () => {
    it('should create purchase order with valid data', async () => {
      const response = await request(app)
        .post('/api/purchase-orders')
        .set(getAuthHeaders(ownerToken))
        .send({
          supplierId: supplier._id.toString(),
          items: [
            {
              productId: product._id.toString(),
              variantSku: 'PO-SKU-1',
              quantity: 10,
              expectedPrice: 15.0,
            },
          ],
          notes: 'Test PO',
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.purchaseOrder.status).toBe(PurchaseOrderStatus.DRAFT);
      expect(response.body.data.purchaseOrder.items).toHaveLength(1);
    });

    it('should require Owner or Manager role', async () => {
      const response = await request(app)
        .post('/api/purchase-orders')
        .set(getAuthHeaders(staffToken))
        .send({
          supplierId: supplier._id.toString(),
          items: [
            {
              productId: product._id.toString(),
              variantSku: 'PO-SKU-1',
              quantity: 10,
              expectedPrice: 15.0,
            },
          ],
        })
        .expect(403);

      expect(response.body.success).toBe(false);
    });

    it('should reject invalid supplier', async () => {
      const fakeSupplierId = '507f1f77bcf86cd799439011';
      const response = await request(app)
        .post('/api/purchase-orders')
        .set(getAuthHeaders(ownerToken))
        .send({
          supplierId: fakeSupplierId,
          items: [
            {
              productId: product._id.toString(),
              variantSku: 'PO-SKU-1',
              quantity: 10,
              expectedPrice: 15.0,
            },
          ],
        })
        .expect(404);

      expect(response.body.success).toBe(false);
    });

    it('should reject invalid product', async () => {
      const fakeProductId = '507f1f77bcf86cd799439011';
      const response = await request(app)
        .post('/api/purchase-orders')
        .set(getAuthHeaders(ownerToken))
        .send({
          supplierId: supplier._id.toString(),
          items: [
            {
              productId: fakeProductId,
              variantSku: 'PO-SKU-1',
              quantity: 10,
              expectedPrice: 15.0,
            },
          ],
        })
        .expect(404);

      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/purchase-orders', () => {
    beforeEach(async () => {
      await PurchaseOrder.create({
        tenantId: tenant._id,
        supplierId: supplier._id,
        status: PurchaseOrderStatus.DRAFT,
        items: [
          {
            productId: product._id,
            variantSku: 'PO-SKU-1',
            quantity: 10,
            expectedPrice: 15.0,
          },
        ],
        totalAmount: 150,
        createdBy: '507f1f77bcf86cd799439011',
      });

      await PurchaseOrder.create({
        tenantId: tenant._id,
        supplierId: supplier._id,
        status: PurchaseOrderStatus.CONFIRMED,
        items: [
          {
            productId: product._id,
            variantSku: 'PO-SKU-1',
            quantity: 20,
            expectedPrice: 15.0,
          },
        ],
        totalAmount: 300,
        createdBy: '507f1f77bcf86cd799439011',
      });
    });

    it('should get purchase orders list', async () => {
      const response = await request(app)
        .get('/api/purchase-orders')
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.purchaseOrders).toHaveLength(2);
    });

    it('should filter by status', async () => {
      const response = await request(app)
        .get(`/api/purchase-orders?status=${PurchaseOrderStatus.DRAFT}`)
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.data.purchaseOrders).toHaveLength(1);
      expect(response.body.data.purchaseOrders[0].status).toBe(PurchaseOrderStatus.DRAFT);
    });

    it('should filter by supplier', async () => {
      const response = await request(app)
        .get(`/api/purchase-orders?supplierId=${supplier._id}`)
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.data.purchaseOrders).toHaveLength(2);
    });
  });

  describe('GET /api/purchase-orders/:id', () => {
    let purchaseOrder: any;

    beforeEach(async () => {
      purchaseOrder = await PurchaseOrder.create({
        tenantId: tenant._id,
        supplierId: supplier._id,
        status: PurchaseOrderStatus.DRAFT,
        items: [
          {
            productId: product._id,
            variantSku: 'PO-SKU-1',
            quantity: 10,
            expectedPrice: 15.0,
          },
        ],
        totalAmount: 150,
        createdBy: '507f1f77bcf86cd799439011',
      });
    });

    it('should get single purchase order', async () => {
      const response = await request(app)
        .get(`/api/purchase-orders/${purchaseOrder._id}`)
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.purchaseOrder.status).toBe(PurchaseOrderStatus.DRAFT);
    });
  });

  describe('PUT /api/purchase-orders/:id/status', () => {
    let purchaseOrder: any;

    beforeEach(async () => {
      purchaseOrder = await PurchaseOrder.create({
        tenantId: tenant._id,
        supplierId: supplier._id,
        status: PurchaseOrderStatus.DRAFT,
        items: [
          {
            productId: product._id,
            variantSku: 'PO-SKU-1',
            quantity: 10,
            expectedPrice: 15.0,
          },
        ],
        totalAmount: 150,
        createdBy: '507f1f77bcf86cd799439011',
      });
    });

    it('should update status from Draft to Sent', async () => {
      const response = await request(app)
        .put(`/api/purchase-orders/${purchaseOrder._id}/status`)
        .set(getAuthHeaders(ownerToken))
        .send({
          status: PurchaseOrderStatus.SENT,
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.purchaseOrder.status).toBe(PurchaseOrderStatus.SENT);
    });

    it('should reject invalid status transition', async () => {
      const response = await request(app)
        .put(`/api/purchase-orders/${purchaseOrder._id}/status`)
        .set(getAuthHeaders(ownerToken))
        .send({
          status: PurchaseOrderStatus.RECEIVED, // Cannot go directly from Draft to Received
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/purchase-orders/:id/receive', () => {
    let purchaseOrder: any;

    beforeEach(async () => {
      purchaseOrder = await PurchaseOrder.create({
        tenantId: tenant._id,
        supplierId: supplier._id,
        status: PurchaseOrderStatus.CONFIRMED,
        items: [
          {
            productId: product._id,
            variantSku: 'PO-SKU-1',
            quantity: 10,
            expectedPrice: 15.0,
          },
        ],
        totalAmount: 150,
        createdBy: '507f1f77bcf86cd799439011',
      });
    });

    it('should receive purchase order and update stock', async () => {
      const initialStock = product.variants[0].stock;

      const response = await request(app)
        .post(`/api/purchase-orders/${purchaseOrder._id}/receive`)
        .set(getAuthHeaders(ownerToken))
        .send({
          items: [
            {
              productId: product._id.toString(),
              variantSku: 'PO-SKU-1',
              receivedQuantity: 10,
              actualPrice: 15.0,
            },
          ],
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.purchaseOrder.status).toBe(PurchaseOrderStatus.RECEIVED);
      expect(response.body.data.stockMovements).toHaveLength(1);

      // Verify stock was updated
      const updatedProduct = await Product.findById(product._id);
      const variant = updatedProduct?.variants.find((v: any) => v.sku === 'PO-SKU-1');
      expect(variant?.stock).toBe(initialStock + 10);
    });

    it('should handle partial receipt', async () => {
      const response = await request(app)
        .post(`/api/purchase-orders/${purchaseOrder._id}/receive`)
        .set(getAuthHeaders(ownerToken))
        .send({
          items: [
            {
              productId: product._id.toString(),
              variantSku: 'PO-SKU-1',
              receivedQuantity: 5, // Partial
              actualPrice: 15.0,
            },
          ],
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      // Status should still be Confirmed (not all items received)
      expect(response.body.data.purchaseOrder.status).toBe(PurchaseOrderStatus.CONFIRMED);
      
      const poItem = response.body.data.purchaseOrder.items[0];
      expect(poItem.receivedQuantity).toBe(5);
    });

    it('should only receive Confirmed POs', async () => {
      const draftPO = await PurchaseOrder.create({
        tenantId: tenant._id,
        supplierId: supplier._id,
        status: PurchaseOrderStatus.DRAFT,
        items: [
          {
            productId: product._id,
            variantSku: 'PO-SKU-1',
            quantity: 10,
            expectedPrice: 15.0,
          },
        ],
        totalAmount: 150,
        createdBy: '507f1f77bcf86cd799439011',
      });

      const response = await request(app)
        .post(`/api/purchase-orders/${draftPO._id}/receive`)
        .set(getAuthHeaders(ownerToken))
        .send({
          items: [
            {
              productId: product._id.toString(),
              variantSku: 'PO-SKU-1',
              receivedQuantity: 10,
            },
          ],
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Confirmed');
    });
  });

  describe('PUT /api/purchase-orders/:id', () => {
    let purchaseOrder: any;

    beforeEach(async () => {
      purchaseOrder = await PurchaseOrder.create({
        tenantId: tenant._id,
        supplierId: supplier._id,
        status: PurchaseOrderStatus.DRAFT,
        items: [
          {
            productId: product._id,
            variantSku: 'PO-SKU-1',
            quantity: 10,
            expectedPrice: 15.0,
          },
        ],
        totalAmount: 150,
        createdBy: '507f1f77bcf86cd799439011',
      });
    });

    it('should update Draft PO', async () => {
      const response = await request(app)
        .put(`/api/purchase-orders/${purchaseOrder._id}`)
        .set(getAuthHeaders(ownerToken))
        .send({
          items: [
            {
              productId: product._id.toString(),
              variantSku: 'PO-SKU-1',
              quantity: 20,
              expectedPrice: 15.0,
            },
          ],
          notes: 'Updated notes',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.purchaseOrder.items[0].quantity).toBe(20);
    });

    it('should prevent updating non-Draft PO', async () => {
      purchaseOrder.status = PurchaseOrderStatus.SENT;
      await purchaseOrder.save();

      const response = await request(app)
        .put(`/api/purchase-orders/${purchaseOrder._id}`)
        .set(getAuthHeaders(ownerToken))
        .send({
          items: [
            {
              productId: product._id.toString(),
              variantSku: 'PO-SKU-1',
              quantity: 20,
              expectedPrice: 15.0,
            },
          ],
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('DELETE /api/purchase-orders/:id', () => {
    let purchaseOrder: any;

    beforeEach(async () => {
      purchaseOrder = await PurchaseOrder.create({
        tenantId: tenant._id,
        supplierId: supplier._id,
        status: PurchaseOrderStatus.DRAFT,
        items: [
          {
            productId: product._id,
            variantSku: 'PO-SKU-1',
            quantity: 10,
            expectedPrice: 15.0,
          },
        ],
        totalAmount: 150,
        createdBy: '507f1f77bcf86cd799439011',
      });
    });

    it('should delete Draft PO', async () => {
      const response = await request(app)
        .delete(`/api/purchase-orders/${purchaseOrder._id}`)
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.success).toBe(true);

      const deleted = await PurchaseOrder.findById(purchaseOrder._id);
      expect(deleted).toBeNull();
    });

    it('should prevent deleting non-Draft PO', async () => {
      purchaseOrder.status = PurchaseOrderStatus.SENT;
      await purchaseOrder.save();

      const response = await request(app)
        .delete(`/api/purchase-orders/${purchaseOrder._id}`)
        .set(getAuthHeaders(ownerToken))
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });
});
