import request from 'supertest';
import app from '../../app';
import { Supplier, PurchaseOrder } from '../../models';
import { UserRole } from '../../types';
import {
  createTestTenant,
  createTestUser,
  loginUser,
  getAuthHeaders,
} from '../helpers/testHelpers';

describe('Supplier Routes', () => {
  let tenant: any;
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
  });

  describe('POST /api/suppliers', () => {
    it('should create supplier with valid data', async () => {
      const response = await request(app)
        .post('/api/suppliers')
        .set(getAuthHeaders(ownerToken))
        .send({
          name: 'Test Supplier',
          contactInfo: {
            email: 'supplier@test.com',
            phone: '+1234567890',
            address: '123 Supplier St',
          },
          notes: 'Test notes',
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.supplier.name).toBe('Test Supplier');
      expect(response.body.data.supplier.contactInfo.email).toBe('supplier@test.com');
    });

    it('should require Owner or Manager role', async () => {
      const response = await request(app)
        .post('/api/suppliers')
        .set(getAuthHeaders(staffToken))
        .send({
          name: 'Test Supplier',
        })
        .expect(403);

      expect(response.body.success).toBe(false);
    });

    it('should reject missing required fields', async () => {
      const response = await request(app)
        .post('/api/suppliers')
        .set(getAuthHeaders(ownerToken))
        .send({})
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/suppliers', () => {
    beforeEach(async () => {
      await Supplier.create({
        tenantId: tenant._id,
        name: 'Supplier 1',
        isActive: true,
      });

      await Supplier.create({
        tenantId: tenant._id,
        name: 'Supplier 2',
        isActive: false,
      });
    });

    it('should get suppliers list', async () => {
      const response = await request(app)
        .get('/api/suppliers')
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.suppliers).toHaveLength(2);
      expect(response.body.data.pagination).toBeDefined();
    });

    it('should filter by isActive', async () => {
      const response = await request(app)
        .get('/api/suppliers?isActive=true')
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.data.suppliers).toHaveLength(1);
      expect(response.body.data.suppliers[0].isActive).toBe(true);
    });
  });

  describe('GET /api/suppliers/:id', () => {
    let supplier: any;

    beforeEach(async () => {
      supplier = await Supplier.create({
        tenantId: tenant._id,
        name: 'Single Supplier',
        contactInfo: {
          email: 'single@test.com',
        },
      });
    });

    it('should get single supplier', async () => {
      const response = await request(app)
        .get(`/api/suppliers/${supplier._id}`)
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.supplier.name).toBe('Single Supplier');
    });

    it('should return 404 for non-existent supplier', async () => {
      const fakeId = '507f1f77bcf86cd799439011';
      const response = await request(app)
        .get(`/api/suppliers/${fakeId}`)
        .set(getAuthHeaders(ownerToken))
        .expect(404);

      expect(response.body.success).toBe(false);
    });
  });

  describe('PUT /api/suppliers/:id', () => {
    let supplier: any;

    beforeEach(async () => {
      supplier = await Supplier.create({
        tenantId: tenant._id,
        name: 'Updateable Supplier',
      });
    });

    it('should update supplier', async () => {
      const response = await request(app)
        .put(`/api/suppliers/${supplier._id}`)
        .set(getAuthHeaders(ownerToken))
        .send({
          name: 'Updated Supplier',
          contactInfo: {
            email: 'updated@test.com',
          },
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.supplier.name).toBe('Updated Supplier');
    });
  });

  describe('DELETE /api/suppliers/:id', () => {
    let supplier: any;
    let supplierWithPO: any;

    beforeEach(async () => {
      supplier = await Supplier.create({
        tenantId: tenant._id,
        name: 'Deletable Supplier',
      });

      supplierWithPO = await Supplier.create({
        tenantId: tenant._id,
        name: 'Supplier With PO',
      });

      // Create a PO for this supplier
      await PurchaseOrder.create({
        tenantId: tenant._id,
        supplierId: supplierWithPO._id,
        status: 'Draft',
        items: [
          {
            productId: '507f1f77bcf86cd799439011',
            variantSku: 'TEST-SKU',
            quantity: 10,
            expectedPrice: 10.0,
          },
        ],
        totalAmount: 100,
        createdBy: '507f1f77bcf86cd799439011',
      });
    });

    it('should delete supplier without POs', async () => {
      const response = await request(app)
        .delete(`/api/suppliers/${supplier._id}`)
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.success).toBe(true);

      const deleted = await Supplier.findById(supplier._id);
      expect(deleted).toBeNull();
    });

    it('should prevent deletion of supplier with POs', async () => {
      const response = await request(app)
        .delete(`/api/suppliers/${supplierWithPO._id}`)
        .set(getAuthHeaders(ownerToken))
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('existing purchase orders');
    });
  });

  describe('POST /api/suppliers/:id/pricing', () => {
    let supplier: any;

    beforeEach(async () => {
      supplier = await Supplier.create({
        tenantId: tenant._id,
        name: 'Pricing Supplier',
      });
    });

    it('should add pricing', async () => {
      const response = await request(app)
        .post(`/api/suppliers/${supplier._id}/pricing`)
        .set(getAuthHeaders(ownerToken))
        .send({
          productId: '507f1f77bcf86cd799439011',
          variantSku: 'TEST-SKU',
          price: 15.99,
        })
        .expect(200);

      expect(response.body.success).toBe(true);
    });
  });

  describe('GET /api/suppliers/:id/pricing', () => {
    let supplier: any;

    beforeEach(async () => {
      supplier = await Supplier.create({
        tenantId: tenant._id,
        name: 'Pricing Supplier',
        pricing: new Map([
          ['507f1f77bcf86cd799439011:TEST-SKU', 15.99],
        ]),
      });
    });

    it('should get supplier pricing', async () => {
      const response = await request(app)
        .get(`/api/suppliers/${supplier._id}/pricing`)
        .set(getAuthHeaders(ownerToken))
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.pricing).toBeDefined();
    });
  });
});
