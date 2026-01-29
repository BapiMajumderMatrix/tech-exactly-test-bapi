# Architecture Documentation

## Multi-Tenant Inventory Management System

This document outlines the architectural decisions, data modeling, concurrency handling, and performance optimization strategies for the Multi-Tenant Inventory Management System.

---

## 1. Multi-Tenancy Approach

### Decision: Row-Level Security with `tenantId` Field

**Approach:** Single MongoDB database with `tenantId` field in all collections to isolate tenant data.

### Why This Approach?

1. **Simplicity & Maintainability**
   - Single database is easier to manage, backup, and monitor
   - No need for dynamic collection/database creation
   - Simpler deployment and scaling

2. **Performance**
   - Proper indexing on `tenantId` provides excellent query performance
   - MongoDB's compound indexes efficiently filter by tenant
   - No cross-database queries needed

3. **Cost-Effective**
   - Single database instance reduces infrastructure costs
   - Efficient resource utilization

4. **Industry Standard**
   - Most common pattern for MongoDB-based SaaS applications
   - Well-documented and battle-tested approach

### Implementation Strategy

- **Automatic Tenant Isolation:** Middleware automatically injects `tenantId` from JWT token into all queries
- **Indexing:** Compound indexes on `(tenantId, _id)` and `(tenantId, field)` for common queries
- **Query Safety:** All database queries MUST include `tenantId` filter - enforced by middleware
- **Data Leakage Prevention:** Tenant context middleware ensures users can only access their tenant's data

### Trade-offs

**Pros:**
- ✅ Simple to implement and maintain
- ✅ Good performance with proper indexing
- ✅ Cost-effective
- ✅ Easy to add cross-tenant analytics (if needed in future)

**Cons:**
- ⚠️ Requires careful query construction (mitigated by middleware)
- ⚠️ Potential for data leakage if middleware fails (mitigated by thorough testing)
- ⚠️ All tenants share same database resources (acceptable for this scale)

### Alternative Approaches Considered

1. **Schema-Based (Separate Collections per Tenant)**
   - ❌ Rejected: Complex management, harder to scale, difficult migrations

2. **Separate Databases (One DB per Tenant)**
   - ❌ Rejected: Resource intensive, complex management, overkill for this use case

---

## 2. Data Modeling Decisions

### 2.1 Product Variants Modeling

### Decision: Embedded Variants in Product Document

**Approach:** Variants stored as subdocuments within the Product document.

```typescript
Product {
  name: string
  description: string
  variants: [
    {
      sku: string
      attributes: { size: "M", color: "Red" }
      stock: number
      price: number
    }
  ]
}
```

### Why This Approach?

1. **Atomic Operations**
   - Product and its variants can be updated atomically
   - No need for transactions when updating product + variants together

2. **Query Efficiency**
   - Single query retrieves product with all variants
   - No joins/population needed
   - Better performance for product listing pages

3. **Data Locality**
   - Variants are tightly coupled to products
   - Natural fit for embedded documents

4. **Simplicity**
   - Simpler codebase - no separate variant collection to manage
   - Easier to understand and maintain

### Trade-offs

**Pros:**
- ✅ Atomic updates
- ✅ Single query for product + variants
- ✅ Simpler code

**Cons:**
- ⚠️ MongoDB 16MB document size limit (not an issue for typical product variants)
- ⚠️ Harder to query variants across products (not needed for this use case)

### Alternative Approach Considered

**Separate Variant Collection (Referenced)**
- ❌ Rejected: Requires joins, more complex updates, no significant benefit for this use case

---

### 2.2 Stock Movement Tracking

### Decision: Separate StockMovement Collection

**Approach:** All stock movements (purchase/sale/return/adjustment) tracked in dedicated collection.

### Why This Approach?

1. **Audit Trail**
   - Complete history of all stock changes
   - Timestamps, user, reason, quantity changes

2. **Query Efficiency**
   - Can query movements independently
   - Efficient for analytics and reporting
   - Indexed by date, product, variant, tenant

3. **Separation of Concerns**
   - Current stock in Product.variants[].stock
   - Historical movements in StockMovement collection
   - Clear separation between current state and history

---

### 2.3 Database Schema Overview

```
Tenant
├── _id
├── name
├── createdAt
└── settings

User
├── _id
├── tenantId (indexed)
├── email (indexed)
├── password (hashed)
├── role (Owner/Manager/Staff)
└── createdAt

Product
├── _id
├── tenantId (indexed)
├── name
├── description
├── category
├── variants[] (embedded)
│   ├── sku (indexed)
│   ├── attributes
│   ├── stock
│   └── price
└── createdAt

StockMovement
├── _id
├── tenantId (indexed)
├── productId (indexed)
├── variantSku (indexed)
├── type (purchase/sale/return/adjustment)
├── quantity
├── userId
├── reason
└── createdAt (indexed)

Supplier
├── _id
├── tenantId (indexed)
├── name
├── contactInfo
├── pricing (productId -> price)
└── createdAt

PurchaseOrder
├── _id
├── tenantId (indexed)
├── supplierId
├── status (Draft/Sent/Confirmed/Received)
├── items[]
│   ├── productId
│   ├── variantSku
│   ├── quantity
│   ├── expectedPrice
│   ├── receivedQuantity
│   └── actualPrice
├── createdAt
└── receivedAt

Order (Sales Order)
├── _id
├── tenantId (indexed)
├── userId
├── status (Pending/Processing/Completed/Cancelled)
├── items[]
│   ├── productId
│   ├── variantSku
│   ├── quantity
│   └── price
├── totalAmount
├── createdAt
└── updatedAt
```

### Indexes Strategy

**Critical Indexes:**
1. `(tenantId, _id)` - Default compound index for all collections
2. `(tenantId, email)` - User lookup
3. `(tenantId, sku)` - Product variant lookup
4. `(tenantId, createdAt)` - Time-based queries
5. `(tenantId, productId, createdAt)` - Stock movement queries
6. `(tenantId, status)` - Order/PO filtering

---

## 3. Concurrency Handling

### Decision: MongoDB Transactions + Atomic Operations

### Why This Approach?

1. **Data Integrity**
   - Transactions ensure all-or-nothing operations
   - Prevents partial updates that could corrupt data

2. **Race Condition Prevention**
   - Atomic operations (`$inc`, `$set` with conditions) prevent negative stock
   - Optimistic locking with version field for conflict detection

3. **Stock Update Strategy**

```typescript
// Atomic stock update with condition
await Product.updateOne(
  { 
    _id: productId, 
    'variants.sku': variantSku,
    'variants.stock': { $gte: quantity } // Prevent negative stock
  },
  { 
    $inc: { 'variants.$.stock': -quantity } 
  }
);
```

4. **Order Processing with Transactions**

```typescript
const session = await mongoose.startSession();
session.startTransaction();

try {
  // 1. Check stock availability
  // 2. Reserve stock (atomic update)
  // 3. Create order
  // 4. Record stock movement
  await session.commitTransaction();
} catch (error) {
  await session.abortTransaction();
  throw error;
} finally {
  session.endSession();
}
```

### Race Condition Scenarios Handled

1. **Concurrent Orders for Same Item**
   - Atomic `$inc` with condition check prevents overselling
   - First order succeeds, second fails if insufficient stock

2. **Stock Updates During Order Processing**
   - Transactions ensure consistency
   - Version field for optimistic locking

3. **Purchase Order Receipt + Sales Order**
   - Transactions prevent conflicts
   - Proper sequencing of operations

### Alternative Approaches Considered

1. **Pessimistic Locking (Application-Level)**
   - ❌ Rejected: Complex, potential deadlocks, poor performance

2. **Optimistic Locking Only**
   - ⚠️ Considered but combined with transactions for better safety

---

## 4. Performance Optimization Strategy

### 4.1 Database Optimization

1. **Indexing**
   - Compound indexes on `(tenantId, field)` for all common queries
   - Index on `createdAt` for time-based queries
   - Index on `status` for filtering

2. **Query Optimization**
   - Use `select()` to limit fields returned
   - Pagination for large result sets
   - Aggregation pipelines for complex queries

3. **Connection Pooling**
   - MongoDB connection pool configured for optimal performance

### 4.2 Dashboard Performance (<2 seconds with 10,000+ products)

**Strategy:**

1. **Aggregation Pipelines**
   - Pre-compute aggregations in MongoDB
   - Use `$group`, `$match`, `$project` for efficient data processing

2. **Caching Strategy**
   - Redis cache for dashboard metrics (future enhancement)
   - Cache TTL: 5 minutes for dashboard data

3. **Indexed Queries**
   - All dashboard queries use indexed fields
   - Limit date ranges (7 days, 30 days) to reduce data scanned

4. **Pagination & Limits**
   - Top 5 sellers: Limit in aggregation
   - Low-stock items: Limit to 50 items
   - Stock movement graph: Aggregate by day/hour

5. **Smart Low-Stock Alerts**
   - Consider pending Purchase Orders in calculation
   - Pre-compute in aggregation pipeline
   - Only show items that will actually be low after considering POs

### Example: Dashboard Query Optimization

```typescript
// Optimized aggregation for inventory value
Product.aggregate([
  { $match: { tenantId } },
  { $unwind: '$variants' },
  {
    $group: {
      _id: null,
      totalValue: {
        $sum: { $multiply: ['$variants.stock', '$variants.price'] }
      }
    }
  }
]);
```

---

## 5. Scalability Considerations

### Current Design Supports:

1. **Horizontal Scaling**
   - Stateless API servers can scale horizontally
   - MongoDB can be scaled with replica sets or sharding

2. **Database Scaling**
   - Indexes support efficient queries at scale
   - Can add read replicas for read-heavy workloads

3. **Future Enhancements**
   - Redis caching layer for frequently accessed data
   - CDN for static assets
   - Message queue for async operations (email notifications, etc.)

### Limitations & Future Improvements

1. **Current Limitations**
   - Single MongoDB instance (can be scaled with replica sets)
   - No caching layer (can be added)
   - Synchronous operations (can be made async with queues)

2. **Future Scalability Improvements**
   - Implement Redis for caching
   - Add database read replicas
   - Implement message queue for background jobs
   - Consider MongoDB sharding if tenant count grows significantly

---

## 6. Security Considerations

1. **Authentication**
   - JWT tokens with expiration
   - Refresh tokens for long-lived sessions
   - Password hashing with bcrypt

2. **Authorization**
   - Role-based access control (RBAC)
   - Owner/Manager/Staff permissions
   - Tenant isolation enforced at middleware level

3. **Data Protection**
   - All queries filtered by tenantId
   - Input validation on all endpoints
   - Rate limiting to prevent abuse
   - Helmet.js for security headers

4. **API Security**
   - CORS configuration
   - Input sanitization
   - SQL injection prevention (N/A for MongoDB, but input validation still important)

---

## 7. Real-time Updates (Socket.io)

### Strategy

1. **Tenant-Based Rooms**
   - Each tenant has its own Socket.io room
   - Users join room based on tenantId from JWT

2. **Events Emitted**
   - `stock:updated` - Stock level changes
   - `order:created` - New order created
   - `po:status-changed` - Purchase order status update
   - `low-stock:alert` - Low stock alert triggered

3. **Authentication**
   - Socket.io connections authenticated via JWT
   - Unauthorized connections rejected

---

## 8. Error Handling Strategy

1. **Consistent Error Responses**
   - Standardized error format
   - Appropriate HTTP status codes
   - User-friendly error messages

2. **Error Logging**
   - Log errors with context
   - Track error rates and patterns

3. **Graceful Degradation**
   - API failures don't crash the application
   - Fallback mechanisms where possible

---

## 9. Testing Strategy

1. **Unit Tests**
   - Test individual functions and methods
   - Mock external dependencies

2. **Integration Tests**
   - Test API endpoints
   - Test database operations
   - Test tenant isolation

3. **E2E Tests**
   - Test complete user flows
   - Test concurrent operations

---

## 10. Deployment Considerations

1. **Environment Variables**
   - All sensitive data in environment variables
   - `.env.example` provided for reference

2. **Database Migrations**
   - Mongoose handles schema migrations
   - Seed script for initial data

3. **Monitoring**
   - Log important events
   - Track performance metrics
   - Monitor error rates

---

## Summary

This architecture prioritizes:
- ✅ **Simplicity** - Easy to understand and maintain
- ✅ **Performance** - Optimized queries and indexes
- ✅ **Data Integrity** - Transactions and atomic operations
- ✅ **Security** - Tenant isolation and RBAC
- ✅ **Scalability** - Can grow with the application

The decisions made balance immediate needs with future scalability, ensuring a robust foundation for the multi-tenant inventory management system.
