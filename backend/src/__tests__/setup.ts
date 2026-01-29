import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Tenant, User, Product, Supplier, PurchaseOrder, Order, StockMovement } from '../models';

let mongoServer: MongoMemoryServer;

/**
 * Setup before all tests
 * Creates an in-memory MongoDB instance
 */
beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const mongoUri = mongoServer.getUri();
  await mongoose.connect(mongoUri);
});

/**
 * Cleanup after each test
 * Clears all collections
 */
afterEach(async () => {
  // Clear all collections using models
  await Promise.all([
    Tenant.deleteMany({}),
    User.deleteMany({}),
    Product.deleteMany({}),
    Supplier.deleteMany({}),
    PurchaseOrder.deleteMany({}),
    Order.deleteMany({}),
    StockMovement.deleteMany({}),
  ]);
});

/**
 * Cleanup after all tests
 * Closes database connection and stops MongoDB server
 */
afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
  await mongoServer.stop();
});
