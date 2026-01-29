import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../config/database';
import {
  Tenant,
  User,
  Product,
  Supplier,
  PurchaseOrder,
  Order,
  StockMovement,
} from '../models';
import { UserRole, PurchaseOrderStatus, OrderStatus, StockMovementType } from '../types';

dotenv.config();

// Helper: date N days ago at start of day
function daysAgo(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(0, 0, 0, 0);
  return d;
}

const seedDatabase = async (): Promise<void> => {
  try {
    await connectDB();

    console.log('🗑️  Clearing existing data...');
    await Promise.all([
      Tenant.deleteMany({}),
      User.deleteMany({}),
      Product.deleteMany({}),
      Supplier.deleteMany({}),
      PurchaseOrder.deleteMany({}),
      Order.deleteMany({}),
      StockMovement.deleteMany({}),
    ]);

    console.log('🌱 Seeding database...');

    // --- Tenants ---
    const tenant1 = await Tenant.create({
      name: 'Acme Corporation',
      settings: {
        currency: 'USD',
        timezone: 'America/New_York',
        lowStockThreshold: 10,
      },
    });

    const tenant2 = await Tenant.create({
      name: 'Tech Solutions Inc',
      settings: {
        currency: 'USD',
        timezone: 'America/Los_Angeles',
        lowStockThreshold: 15,
      },
    });

    const tenant3 = await Tenant.create({
      name: 'Retail Plus Ltd',
      settings: {
        currency: 'GBP',
        timezone: 'Europe/London',
        lowStockThreshold: 8,
      },
    });

    console.log('✅ Created tenants');

    // --- Users (use User.create so pre('save') hashes passwords; insertMany skips middleware) ---
    const owner1 = await User.create({ tenantId: tenant1._id, email: 'owner@acme.com', password: 'password123', firstName: 'John', lastName: 'Owner', role: UserRole.OWNER });
    const manager1 = await User.create({ tenantId: tenant1._id, email: 'manager@acme.com', password: 'password123', firstName: 'Jane', lastName: 'Manager', role: UserRole.MANAGER });
    const manager1b = await User.create({ tenantId: tenant1._id, email: 'jane.doe@acme.com', password: 'password123', firstName: 'Jane', lastName: 'Doe', role: UserRole.MANAGER });
    const staff1 = await User.create({ tenantId: tenant1._id, email: 'staff@acme.com', password: 'password123', firstName: 'Bob', lastName: 'Staff', role: UserRole.STAFF });
    const staff1b = await User.create({ tenantId: tenant1._id, email: 'alice@acme.com', password: 'password123', firstName: 'Alice', lastName: 'Smith', role: UserRole.STAFF });

    const owner2 = await User.create({ tenantId: tenant2._id, email: 'owner@techsolutions.com', password: 'password123', firstName: 'Alice', lastName: 'Owner', role: UserRole.OWNER });
    const manager2 = await User.create({ tenantId: tenant2._id, email: 'manager@techsolutions.com', password: 'password123', firstName: 'Charlie', lastName: 'Manager', role: UserRole.MANAGER });
    const manager2b = await User.create({ tenantId: tenant2._id, email: 'dana@techsolutions.com', password: 'password123', firstName: 'Dana', lastName: 'Lee', role: UserRole.MANAGER });
    const staff2 = await User.create({ tenantId: tenant2._id, email: 'evan@techsolutions.com', password: 'password123', firstName: 'Evan', lastName: 'Brown', role: UserRole.STAFF });
    const staff2b = await User.create({ tenantId: tenant2._id, email: 'frank@techsolutions.com', password: 'password123', firstName: 'Frank', lastName: 'Wilson', role: UserRole.STAFF });

    const owner3 = await User.create({ tenantId: tenant3._id, email: 'owner@retailplus.com', password: 'password123', firstName: 'Oliver', lastName: 'Owner', role: UserRole.OWNER });
    const manager3 = await User.create({ tenantId: tenant3._id, email: 'manager@retailplus.com', password: 'password123', firstName: 'Emma', lastName: 'Manager', role: UserRole.MANAGER });
    const staff3 = await User.create({ tenantId: tenant3._id, email: 'staff@retailplus.com', password: 'password123', firstName: 'James', lastName: 'Staff', role: UserRole.STAFF });
    const staff3b = await User.create({ tenantId: tenant3._id, email: 'sophie@retailplus.com', password: 'password123', firstName: 'Sophie', lastName: 'Taylor', role: UserRole.STAFF });

    console.log('✅ Created users');

    // --- Suppliers (many per tenant) ---
    const supplierNames1 = [
      'Global Supplies Co', 'Quality Materials Ltd', 'East Coast Wholesale', 'Metro Distributors',
      'Premier Parts Inc', 'Summit Trading Co', 'Atlantic Goods', 'Pacific Imports',
    ];
    const suppliers1 = await Supplier.insertMany(
      supplierNames1.map((name, i) => ({
        tenantId: tenant1._id,
        name,
        contactInfo: {
          email: `contact${i + 1}@supplier.com`,
          phone: `+1-555-${String(1000 + i).slice(-4)}`,
          address: `${100 + i} Supply St, New York, NY 10001`,
        },
        isActive: true,
      }))
    );

    const supplierNames2 = [
      'Tech Parts Warehouse', 'Digital Components Ltd', 'Silicon Valley Supply', 'Cloud Hardware Co',
      'Data Drives Inc', 'Cable World', 'Monitor Masters', 'Keyboard Kings',
    ];
    const suppliers2 = await Supplier.insertMany(
      supplierNames2.map((name, i) => ({
        tenantId: tenant2._id,
        name,
        contactInfo: {
          email: `tech${i + 1}@supplier.com`,
          phone: `+1-555-${String(2000 + i).slice(-4)}`,
        },
        isActive: true,
      }))
    );

    const supplierNames3 = [
      'UK Wholesale Ltd', 'Euro Supplies', 'London Trading', 'Manchester Goods',
      'Birmingham Parts', 'Scottish Imports',
    ];
    const suppliers3 = await Supplier.insertMany(
      supplierNames3.map((name, i) => ({
        tenantId: tenant3._id,
        name,
        contactInfo: {
          email: `uk${i + 1}@supplier.co.uk`,
          phone: `+44-20-${7000 + i}`,
        },
        isActive: true,
      }))
    );

    console.log('✅ Created suppliers');

    // --- Products (many per tenant, multiple variants, some low stock) ---
    const productSpecs1: Array<{ name: string; description: string; category: string; variants: Array<{ sku: string; attributes: Record<string, string>; stock: number; price: number; cost: number }> }> = [
      {
        name: 'Cotton T-Shirt',
        description: 'Comfortable cotton t-shirt in various sizes and colors',
        category: 'Apparel',
        variants: [
          { sku: 'TSHIRT-SM-RED', attributes: { size: 'S', color: 'Red' }, stock: 50, price: 19.99, cost: 10 },
          { sku: 'TSHIRT-M-RED', attributes: { size: 'M', color: 'Red' }, stock: 75, price: 19.99, cost: 10 },
          { sku: 'TSHIRT-L-RED', attributes: { size: 'L', color: 'Red' }, stock: 30, price: 19.99, cost: 10 },
          { sku: 'TSHIRT-SM-BLUE', attributes: { size: 'S', color: 'Blue' }, stock: 45, price: 19.99, cost: 10 },
          { sku: 'TSHIRT-M-BLUE', attributes: { size: 'M', color: 'Blue' }, stock: 60, price: 19.99, cost: 10 },
          { sku: 'TSHIRT-L-BLUE', attributes: { size: 'L', color: 'Blue' }, stock: 25, price: 19.99, cost: 10 },
        ],
      },
      {
        name: 'Wireless Mouse',
        description: 'Ergonomic wireless mouse with USB receiver',
        category: 'Electronics',
        variants: [
          { sku: 'MOUSE-BLACK', attributes: { color: 'Black' }, stock: 100, price: 29.99, cost: 15 },
          { sku: 'MOUSE-WHITE', attributes: { color: 'White' }, stock: 80, price: 29.99, cost: 15 },
        ],
      },
      {
        name: 'Notebook Set',
        description: 'Set of 3 notebooks with lined pages',
        category: 'Stationery',
        variants: [{ sku: 'NOTEBOOK-SET', attributes: {}, stock: 5, price: 12.99, cost: 6 }],
      },
      {
        name: 'Desk Lamp',
        description: 'LED desk lamp with adjustable brightness',
        category: 'Office',
        variants: [
          { sku: 'LAMP-BLACK', attributes: { color: 'Black' }, stock: 40, price: 34.99, cost: 18 },
          { sku: 'LAMP-WHITE', attributes: { color: 'White' }, stock: 35, price: 34.99, cost: 18 },
        ],
      },
      {
        name: 'Stainless Steel Bottle',
        description: '500ml insulated water bottle',
        category: 'Accessories',
        variants: [
          { sku: 'BOTTLE-SILVER', attributes: { color: 'Silver' }, stock: 120, price: 24.99, cost: 12 },
          { sku: 'BOTTLE-BLACK', attributes: { color: 'Black' }, stock: 90, price: 24.99, cost: 12 },
        ],
      },
      {
        name: 'USB-C Hub',
        description: '7-in-1 USB-C hub with HDMI and SD card',
        category: 'Electronics',
        variants: [{ sku: 'HUB-7IN1', attributes: {}, stock: 55, price: 49.99, cost: 26 }],
      },
      {
        name: 'Wireless Keyboard',
        description: 'Slim wireless keyboard',
        category: 'Electronics',
        variants: [
          { sku: 'KB-BLACK', attributes: { color: 'Black' }, stock: 70, price: 39.99, cost: 20 },
          { sku: 'KB-WHITE', attributes: { color: 'White' }, stock: 3, price: 39.99, cost: 20 },
        ],
      },
      {
        name: 'Paper Clips Box',
        description: 'Box of 100 assorted paper clips',
        category: 'Stationery',
        variants: [{ sku: 'CLIPS-100', attributes: {}, stock: 200, price: 4.99, cost: 2 }],
      },
      {
        name: 'Whiteboard Markers Set',
        description: 'Set of 4 dry-erase markers',
        category: 'Stationery',
        variants: [{ sku: 'MARKERS-4', attributes: {}, stock: 8, price: 9.99, cost: 5 }],
      },
      {
        name: 'Hoodie',
        description: 'Unisex cotton hoodie',
        category: 'Apparel',
        variants: [
          { sku: 'HOOD-S-BLACK', attributes: { size: 'S', color: 'Black' }, stock: 20, price: 44.99, cost: 22 },
          { sku: 'HOOD-M-BLACK', attributes: { size: 'M', color: 'Black' }, stock: 35, price: 44.99, cost: 22 },
          { sku: 'HOOD-L-BLACK', attributes: { size: 'L', color: 'Black' }, stock: 15, price: 44.99, cost: 22 },
        ],
      },
    ];

    const products1 = await Product.insertMany(
      productSpecs1.map((p) => ({
        tenantId: tenant1._id,
        name: p.name,
        description: p.description,
        category: p.category,
        variants: p.variants.map((v) => ({ ...v, attributes: v.attributes })),
      }))
    );

    const productSpecs2: Array<{ name: string; description: string; category: string; variants: Array<{ sku: string; attributes: Record<string, string>; stock: number; price: number; cost: number }> }> = [
      {
        name: 'Laptop Stand',
        description: 'Adjustable aluminum laptop stand',
        category: 'Accessories',
        variants: [
          { sku: 'STAND-SILVER', attributes: { color: 'Silver' }, stock: 40, price: 49.99, cost: 25 },
          { sku: 'STAND-BLACK', attributes: { color: 'Black' }, stock: 35, price: 49.99, cost: 25 },
        ],
      },
      {
        name: 'Webcam HD',
        description: '1080p webcam with built-in mic',
        category: 'Electronics',
        variants: [{ sku: 'WEBCAM-1080', attributes: {}, stock: 60, price: 69.99, cost: 35 }],
      },
      {
        name: 'Mechanical Keyboard',
        description: 'RGB mechanical keyboard',
        category: 'Electronics',
        variants: [
          { sku: 'MKB-RED', attributes: { switch: 'Red' }, stock: 25, price: 89.99, cost: 48 },
          { sku: 'MKB-BLUE', attributes: { switch: 'Blue' }, stock: 30, price: 89.99, cost: 48 },
        ],
      },
      {
        name: 'Monitor 24"',
        description: '24 inch Full HD monitor',
        category: 'Electronics',
        variants: [{ sku: 'MON-24', attributes: {}, stock: 18, price: 179.99, cost: 95 }],
      },
      {
        name: 'Laptop Sleeve',
        description: 'Padded laptop sleeve 13-15"',
        category: 'Accessories',
        variants: [
          { sku: 'SLEEVE-GREY', attributes: { color: 'Grey' }, stock: 45, price: 29.99, cost: 15 },
          { sku: 'SLEEVE-NAVY', attributes: { color: 'Navy' }, stock: 40, price: 29.99, cost: 15 },
        ],
      },
      {
        name: 'USB Flash Drive 32GB',
        description: '32GB USB 3.0 flash drive',
        category: 'Electronics',
        variants: [{ sku: 'USB32', attributes: {}, stock: 150, price: 14.99, cost: 7 }],
      },
      {
        name: 'HDMI Cable 2m',
        description: 'High-speed HDMI cable 2 meter',
        category: 'Accessories',
        variants: [{ sku: 'HDMI-2M', attributes: {}, stock: 80, price: 12.99, cost: 6 }],
      },
      {
        name: 'Headset with Mic',
        description: 'Over-ear headset with noise cancellation',
        category: 'Electronics',
        variants: [
          { sku: 'HEADSET-BLACK', attributes: { color: 'Black' }, stock: 22, price: 59.99, cost: 30 },
          { sku: 'HEADSET-WHITE', attributes: { color: 'White' }, stock: 6, price: 59.99, cost: 30 },
        ],
      },
      {
        name: 'Screen Cleaner Kit',
        description: 'Screen cleaner and microfiber cloth',
        category: 'Accessories',
        variants: [{ sku: 'CLEAN-KIT', attributes: {}, stock: 90, price: 9.99, cost: 4 }],
      },
      {
        name: 'Docking Station',
        description: 'USB-C docking station with dual monitors',
        category: 'Electronics',
        variants: [{ sku: 'DOCK-USBC', attributes: {}, stock: 12, price: 199.99, cost: 110 }],
      },
    ];

    const products2 = await Product.insertMany(
      productSpecs2.map((p) => ({
        tenantId: tenant2._id,
        name: p.name,
        description: p.description,
        category: p.category,
        variants: p.variants.map((v) => ({ ...v, attributes: v.attributes })),
      }))
    );

    const productSpecs3: Array<{ name: string; description: string; category: string; variants: Array<{ sku: string; attributes: Record<string, string>; stock: number; price: number; cost: number }> }> = [
      {
        name: 'Tea Assortment Box',
        description: 'Selection of 20 premium tea bags',
        category: 'Food & Drink',
        variants: [{ sku: 'TEA-BOX', attributes: {}, stock: 65, price: 14.99, cost: 7 }],
      },
      {
        name: 'Coffee Mug',
        description: 'Ceramic coffee mug 350ml',
        category: 'Kitchen',
        variants: [
          { sku: 'MUG-WHITE', attributes: { color: 'White' }, stock: 50, price: 11.99, cost: 5 },
          { sku: 'MUG-BLACK', attributes: { color: 'Black' }, stock: 45, price: 11.99, cost: 5 },
        ],
      },
      {
        name: 'Desk Organiser',
        description: 'Multi-compartment desk organiser',
        category: 'Office',
        variants: [{ sku: 'ORGANISER', attributes: {}, stock: 28, price: 24.99, cost: 12 }],
      },
      {
        name: 'Sticky Notes Pack',
        description: 'Pack of 6 sticky note pads',
        category: 'Stationery',
        variants: [{ sku: 'STICKY-6', attributes: {}, stock: 4, price: 5.99, cost: 2 }],
      },
      {
        name: 'Ballpoint Pen 4-Pack',
        description: 'Blue ballpoint pens 4 pack',
        category: 'Stationery',
        variants: [{ sku: 'PEN-4', attributes: {}, stock: 120, price: 3.99, cost: 1.5 }],
      },
      {
        name: 'A4 Notebook',
        description: 'A4 ruled notebook 96 pages',
        category: 'Stationery',
        variants: [
          { sku: 'A4-RED', attributes: { color: 'Red' }, stock: 35, price: 6.99, cost: 3 },
          { sku: 'A4-BLUE', attributes: { color: 'Blue' }, stock: 40, price: 6.99, cost: 3 },
        ],
      },
    ];

    const products3 = await Product.insertMany(
      productSpecs3.map((p) => ({
        tenantId: tenant3._id,
        name: p.name,
        description: p.description,
        category: p.category,
        variants: p.variants.map((v) => ({ ...v, attributes: v.attributes })),
      }))
    );

    console.log('✅ Created products');

    // --- Purchase Orders (mix of statuses per tenant) ---
    const poStatuses = [PurchaseOrderStatus.DRAFT, PurchaseOrderStatus.SENT, PurchaseOrderStatus.CONFIRMED, PurchaseOrderStatus.RECEIVED];
    const poList1: Array<{ status: PurchaseOrderStatus; supplierIndex: number; productIndex: number; qty: number; price: number; createdBy: typeof owner1._id; receivedAt?: Date }> = [];
    for (let i = 0; i < 28; i++) {
      const status = poStatuses[i % 4];
      const v = productSpecs1[i % productSpecs1.length].variants[0];
      poList1.push({
        status,
        supplierIndex: i % suppliers1.length,
        productIndex: i % products1.length,
        qty: 10 + (i % 30),
        price: v.cost,
        createdBy: [owner1._id, manager1._id, manager1b._id][i % 3],
        receivedAt: status === PurchaseOrderStatus.RECEIVED ? daysAgo(i % 5) : undefined,
      });
    }

    await PurchaseOrder.insertMany(
      poList1.map((po) => ({
        tenantId: tenant1._id,
        supplierId: suppliers1[po.supplierIndex]._id,
        status: po.status,
        items: [
          {
            productId: products1[po.productIndex]._id,
            variantSku: productSpecs1[po.productIndex].variants[0].sku,
            quantity: po.qty,
            expectedPrice: po.price,
            ...(po.status === PurchaseOrderStatus.RECEIVED ? { receivedQuantity: po.qty, actualPrice: po.price } : {}),
          },
        ],
        createdBy: po.createdBy,
        receivedAt: po.receivedAt,
      }))
    );

    const poList2: Array<{ status: PurchaseOrderStatus; supplierIndex: number; productIndex: number; variantSku: string; qty: number; price: number; createdBy: typeof owner2._id }> = [];
    for (let i = 0; i < 25; i++) {
      const status = poStatuses[i % 4];
      const spec = productSpecs2[i % productSpecs2.length];
      const v = spec.variants[0];
      poList2.push({
        status,
        supplierIndex: i % suppliers2.length,
        productIndex: i % products2.length,
        variantSku: v.sku,
        qty: 5 + (i % 20),
        price: v.cost,
        createdBy: [owner2._id, manager2._id][i % 2],
      });
    }

    await PurchaseOrder.insertMany(
      poList2.map((po, i) => ({
        tenantId: tenant2._id,
        supplierId: suppliers2[po.supplierIndex]._id,
        status: po.status,
        items: [
          {
            productId: products2[po.productIndex]._id,
            variantSku: po.variantSku,
            quantity: po.qty,
            expectedPrice: po.price,
            ...(po.status === PurchaseOrderStatus.RECEIVED ? { receivedQuantity: po.qty, actualPrice: po.price } : {}),
          },
        ],
        createdBy: po.createdBy,
        receivedAt: po.status === PurchaseOrderStatus.RECEIVED ? daysAgo(i % 7) : undefined,
      }))
    );

    const poList3: Array<{ status: PurchaseOrderStatus; supplierIndex: number; productIndex: number; variantSku: string; qty: number; price: number }> = [];
    for (let i = 0; i < 15; i++) {
      const status = poStatuses[i % 4];
      const spec = productSpecs3[i % productSpecs3.length];
      const v = spec.variants[0];
      poList3.push({
        status,
        supplierIndex: i % suppliers3.length,
        productIndex: i % products3.length,
        variantSku: v.sku,
        qty: 20 + (i % 15),
        price: v.cost,
      });
    }

    await PurchaseOrder.insertMany(
      poList3.map((po, i) => ({
        tenantId: tenant3._id,
        supplierId: suppliers3[po.supplierIndex]._id,
        status: po.status,
        items: [
          {
            productId: products3[po.productIndex]._id,
            variantSku: po.variantSku,
            quantity: po.qty,
            expectedPrice: po.price,
            ...(po.status === PurchaseOrderStatus.RECEIVED ? { receivedQuantity: po.qty, actualPrice: po.price } : {}),
          },
        ],
        createdBy: owner3._id,
        receivedAt: po.status === PurchaseOrderStatus.RECEIVED ? daysAgo(i % 4) : undefined,
      }))
    );

    console.log('✅ Created purchase orders');

    // --- Sales Orders (many per tenant, mix of statuses; many completed in last 30 days for dashboard) ---
    const orderStatuses = [OrderStatus.PENDING, OrderStatus.PROCESSING, OrderStatus.COMPLETED, OrderStatus.CANCELLED];
    const t1Users = [owner1, manager1, manager1b, staff1, staff1b];
    const orders1Data: Array<{ status: OrderStatus; productIndex: number; variantSku: string; qty: number; price: number; userId: typeof staff1._id; createdAt: Date }> = [];
    // Create more orders with emphasis on COMPLETED status and recent dates
    for (let i = 0; i < 70; i++) {
      // Bias towards COMPLETED: 40% completed, 25% processing, 25% pending, 10% cancelled
      let status: OrderStatus;
      if (i % 10 < 4) status = OrderStatus.COMPLETED;
      else if (i % 10 < 6) status = OrderStatus.PROCESSING;
      else if (i % 10 < 9) status = OrderStatus.PENDING;
      else status = OrderStatus.CANCELLED;
      
      const spec = productSpecs1[i % productSpecs1.length];
      const v = spec.variants[i % spec.variants.length];
      // Distribute dates: 70% within last 20 days, 30% within last 30 days
      const daysBack = i % 10 < 7 ? (i % 20) : (20 + (i % 10));
      orders1Data.push({
        status,
        productIndex: i % products1.length,
        variantSku: v.sku,
        qty: 1 + (i % 5),
        price: v.price,
        userId: t1Users[i % t1Users.length]._id,
        createdAt: daysAgo(daysBack),
      });
    }

    const orders1 = await Order.insertMany(
      orders1Data.map((o) => ({
        tenantId: tenant1._id,
        userId: o.userId,
        status: o.status,
        items: [
          {
            productId: products1[o.productIndex]._id,
            variantSku: o.variantSku,
            quantity: o.qty,
            price: o.price,
          },
        ],
        createdAt: o.createdAt,
      }))
    );

    const t2Users = [owner2, manager2, manager2b, staff2, staff2b];
    const orders2Data: Array<{ status: OrderStatus; productIndex: number; variantSku: string; qty: number; price: number; userId: typeof staff2._id; createdAt: Date }> = [];
    // Create more orders with emphasis on COMPLETED status and recent dates
    for (let i = 0; i < 60; i++) {
      // Bias towards COMPLETED: 40% completed, 25% processing, 25% pending, 10% cancelled
      let status: OrderStatus;
      if (i % 10 < 4) status = OrderStatus.COMPLETED;
      else if (i % 10 < 6) status = OrderStatus.PROCESSING;
      else if (i % 10 < 9) status = OrderStatus.PENDING;
      else status = OrderStatus.CANCELLED;
      
      const spec = productSpecs2[i % productSpecs2.length];
      const v = spec.variants[i % spec.variants.length];
      // Distribute dates: 70% within last 20 days, 30% within last 30 days
      const daysBack = i % 10 < 7 ? (i % 20) : (20 + (i % 10));
      orders2Data.push({
        status,
        productIndex: i % products2.length,
        variantSku: v.sku,
        qty: 1 + (i % 3),
        price: v.price,
        userId: t2Users[i % t2Users.length]._id,
        createdAt: daysAgo(daysBack),
      });
    }

    await Order.insertMany(
      orders2Data.map((o) => ({
        tenantId: tenant2._id,
        userId: o.userId,
        status: o.status,
        items: [
          {
            productId: products2[o.productIndex]._id,
            variantSku: o.variantSku,
            quantity: o.qty,
            price: o.price,
          },
        ],
        createdAt: o.createdAt,
      }))
    );

    const t3Users = [owner3, manager3, staff3, staff3b];
    const orders3Data: Array<{ status: OrderStatus; productIndex: number; variantSku: string; qty: number; price: number; userId: typeof staff3._id; createdAt: Date }> = [];
    for (let i = 0; i < 40; i++) {
      const status = orderStatuses[i % 4];
      const spec = productSpecs3[i % productSpecs3.length];
      const v = spec.variants[i % spec.variants.length];
      orders3Data.push({
        status,
        productIndex: i % products3.length,
        variantSku: v.sku,
        qty: 1 + (i % 4),
        price: v.price,
        userId: t3Users[i % t3Users.length]._id,
        createdAt: daysAgo(i % 25),
      });
    }

    await Order.insertMany(
      orders3Data.map((o) => ({
        tenantId: tenant3._id,
        userId: o.userId,
        status: o.status,
        items: [
          {
            productId: products3[o.productIndex]._id,
            variantSku: o.variantSku,
            quantity: o.qty,
            price: o.price,
          },
        ],
        createdAt: o.createdAt,
      }))
    );

    console.log('✅ Created sales orders');

    // --- Stock movements (spread over last 14 days so dashboard chart and summary are populated) ---
    const movementTypes = [StockMovementType.PURCHASE, StockMovementType.SALE, StockMovementType.RETURN, StockMovementType.ADJUSTMENT];
    const tenant1Movements: Array<{
      tenantId: mongoose.Types.ObjectId;
      productId: mongoose.Types.ObjectId;
      variantSku: string;
      type: StockMovementType;
      quantity: number;
      previousStock: number;
      newStock: number;
      userId: mongoose.Types.ObjectId;
      reason: string;
      referenceId?: mongoose.Types.ObjectId;
      referenceType?: 'Order' | 'PurchaseOrder' | 'Adjustment';
      createdAt: Date;
    }> = [];

    for (let day = 0; day < 14; day++) {
      const createdAt = daysAgo(day);
      const countPerDay = 5 + (day % 6);
      for (let j = 0; j < countPerDay; j++) {
        const type = movementTypes[(day + j) % 4];
        const productIndex = (day + j) % products1.length;
        const product = products1[productIndex];
        const spec = productSpecs1[productIndex];
        const variant = spec.variants[j % spec.variants.length];
        const qty = type === StockMovementType.SALE || type === StockMovementType.ADJUSTMENT ? -(1 + (j % 3)) : 5 + (j % 15);
        const prev = 20 + (day + j) % 80;
        const next = Math.max(0, prev + qty);
        tenant1Movements.push({
          tenantId: tenant1._id,
          productId: product._id,
          variantSku: variant.sku,
          type,
          quantity: qty,
          previousStock: prev,
          newStock: next,
          userId: [manager1._id, staff1._id, owner1._id][j % 3],
          reason: type === StockMovementType.PURCHASE ? 'PO receipt' : type === StockMovementType.SALE ? 'Order fulfillment' : type === StockMovementType.ADJUSTMENT ? 'Stock count correction' : 'Customer return',
          referenceId: type === StockMovementType.SALE && orders1[j % orders1.length] ? orders1[j % orders1.length]._id : undefined,
          referenceType: type === StockMovementType.SALE ? 'Order' : type === StockMovementType.PURCHASE ? 'PurchaseOrder' : 'Adjustment',
          createdAt,
        });
      }
    }

    await StockMovement.insertMany(tenant1Movements);

    // Tenant 2 stock movements - focus on last 7 days for chart
    const tenant2Movements: Array<{
      tenantId: mongoose.Types.ObjectId;
      productId: mongoose.Types.ObjectId;
      variantSku: string;
      type: StockMovementType;
      quantity: number;
      previousStock: number;
      newStock: number;
      userId: mongoose.Types.ObjectId;
      reason: string;
      createdAt: Date;
    }> = [];
    // Focus on last 7 days (days 0-6) with more data, then add some for days 7-13
    for (let day = 0; day < 14; day++) {
      const createdAt = daysAgo(day);
      // More movements in last 7 days (days 0-6)
      const countPerDay = day < 7 ? 6 + (day % 3) : 2 + (day % 2);
      for (let j = 0; j < countPerDay; j++) {
        const type = movementTypes[(day + j) % 4];
        const productIndex = (day + j) % products2.length;
        const product = products2[productIndex];
        const spec = productSpecs2[productIndex];
        const variant = spec.variants[j % spec.variants.length];
        const qty = type === StockMovementType.SALE ? -(1 + (j % 2)) : 3 + (j % 10);
        const prev = 10 + (day + j) % 50;
        const next = Math.max(0, prev + qty);
        tenant2Movements.push({
          tenantId: tenant2._id,
          productId: product._id,
          variantSku: variant.sku,
          type,
          quantity: qty,
          previousStock: prev,
          newStock: next,
          userId: [manager2._id, staff2._id][j % 2],
          reason: type === StockMovementType.PURCHASE ? 'PO receipt' : type === StockMovementType.SALE ? 'Order fulfillment' : 'Adjustment',
          createdAt,
        });
      }
    }
    await StockMovement.insertMany(tenant2Movements);

    // Tenant 3 stock movements
    const tenant3Movements: Array<{
      tenantId: mongoose.Types.ObjectId;
      productId: mongoose.Types.ObjectId;
      variantSku: string;
      type: StockMovementType;
      quantity: number;
      previousStock: number;
      newStock: number;
      userId: mongoose.Types.ObjectId;
      reason: string;
      createdAt: Date;
    }> = [];
    for (let day = 0; day < 10; day++) {
      const createdAt = daysAgo(day);
      for (let j = 0; j < 3; j++) {
        const type = movementTypes[(day + j) % 4];
        const productIndex = (day + j) % products3.length;
        const product = products3[productIndex];
        const spec = productSpecs3[productIndex];
        const variant = spec.variants[j % spec.variants.length];
        const qty = type === StockMovementType.SALE ? -1 : 5 + (j % 8);
        const prev = 15 + (day + j) % 40;
        const next = Math.max(0, prev + qty);
        tenant3Movements.push({
          tenantId: tenant3._id,
          productId: product._id,
          variantSku: variant.sku,
          type,
          quantity: qty,
          previousStock: prev,
          newStock: next,
          userId: manager3._id,
          reason: 'Stock movement',
          createdAt,
        });
      }
    }
    await StockMovement.insertMany(tenant3Movements);

    console.log('✅ Created stock movements');

    console.log('\n🎉 Database seeded successfully!\n');

    console.log('📋 Test Credentials:\n');
    console.log('Tenant 1: Acme Corporation');
    console.log('  Owner:   owner@acme.com / password123');
    console.log('  Manager: manager@acme.com / password123');
    console.log('  Staff:   staff@acme.com / password123\n');
    console.log('Tenant 2: Tech Solutions Inc');
    console.log('  Owner:   owner@techsolutions.com / password123');
    console.log('  Manager: manager@techsolutions.com / password123\n');
    console.log('Tenant 3: Retail Plus Ltd');
    console.log('  Owner:   owner@retailplus.com / password123');
    console.log('  Manager: manager@retailplus.com / password123\n');

    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding database:', error);
    process.exit(1);
  }
};

if (require.main === module) {
  seedDatabase();
}

export default seedDatabase;
