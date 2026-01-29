# Testing Guide with Jest

## Overview

This project uses **Jest** with **Supertest** for API testing. Tests run against an in-memory MongoDB database using `mongodb-memory-server` for isolation and speed.

## Test Structure

```
backend/
├── src/
│   ├── __tests__/
│   │   ├── setup.ts              # Test setup/teardown
│   │   ├── helpers/
│   │   │   └── testHelpers.ts   # Test utility functions
│   │   └── routes/
│   │       └── auth.test.ts      # Auth route tests
│   └── ...
├── jest.config.js                # Jest configuration
└── package.json
```

## Running Tests

### Run all tests
```bash
npm test
```

### Run tests in watch mode (auto-rerun on file changes)
```bash
npm run test:watch
```

### Run tests with coverage report
```bash
npm run test:coverage
```

### Run specific test file
```bash
npm run test:auth
# or
npm test -- auth.test.ts
```

### Run tests matching a pattern
```bash
npm test -- --testNamePattern="login"
```

## Test Configuration

### Jest Configuration (`jest.config.js`)

- **Preset:** `ts-jest` (TypeScript support)
- **Test Environment:** Node.js
- **Test Timeout:** 30 seconds (for database operations)
- **Coverage:** Excludes types, interfaces, and config files

### Test Setup (`src/__tests__/setup.ts`)

- Creates in-memory MongoDB instance before all tests
- Clears all collections after each test
- Closes database connection after all tests

## Writing Tests

### Example Test Structure

```typescript
import request from 'supertest';
import app from '../../app';
import { createTestTenant, createTestUser } from '../helpers/testHelpers';

describe('Feature Name', () => {
  let tenant: any;
  let user: any;

  beforeEach(async () => {
    // Setup test data before each test
    tenant = await createTestTenant('Test Company');
    user = await createTestUser(tenant._id, {
      email: 'test@example.com',
      role: UserRole.OWNER,
    });
  });

  describe('POST /api/endpoint', () => {
    it('should do something', async () => {
      const response = await request(app)
        .post('/api/endpoint')
        .send({ data: 'value' })
        .expect(200);

      expect(response.body.success).toBe(true);
    });
  });
});
```

### Test Helpers

Available helper functions in `src/__tests__/helpers/testHelpers.ts`:

- `createTestTenant(name)` - Create a test tenant
- `createTestUser(tenantId, overrides)` - Create a test user
- `loginUser(request, email, password)` - Login and get token
- `getAuthHeaders(token)` - Get Authorization header

### Example: Testing Protected Routes

```typescript
it('should access protected route with valid token', async () => {
  const { token } = await loginUser(request(app), 'user@test.com', 'password123');
  
  const response = await request(app)
    .get('/api/protected')
    .set(getAuthHeaders(token))
    .expect(200);
    
  expect(response.body.success).toBe(true);
});
```

## Current Test Coverage

### Auth Routes (`auth.test.ts`)

✅ **21 tests passing:**

**Login Tests:**
- ✓ Login with valid credentials
- ✓ Reject invalid email
- ✓ Reject invalid password
- ✓ Reject missing email
- ✓ Reject invalid email format
- ✓ Update lastLogin timestamp

**Get Current User Tests:**
- ✓ Return user info with valid token
- ✓ Reject request without token
- ✓ Reject request with invalid token
- ✓ Reject request with expired token

**Refresh Token Tests:**
- ✓ Refresh with valid refresh token
- ✓ Reject without refresh token
- ✓ Reject with invalid refresh token

**Register Tests:**
- ✓ Register new user with valid data
- ✓ Reject duplicate user in tenant
- ✓ Reject missing required fields
- ✓ Reject invalid email format
- ✓ Reject short password

**Role-Based Access Tests:**
- ✓ Owner can access protected routes
- ✓ Manager can access protected routes
- ✓ Staff can access protected routes

## Test Best Practices

1. **Isolation:** Each test is independent - database is cleared between tests
2. **Setup/Teardown:** Use `beforeEach` and `afterEach` for test data
3. **Descriptive Names:** Use clear test descriptions
4. **Assertions:** Test both success and error cases
5. **Coverage:** Aim for high coverage of business logic

## Coverage Reports

After running `npm run test:coverage`, view the HTML report:

```bash
open coverage/lcov-report/index.html
```

Coverage includes:
- Line coverage
- Function coverage
- Branch coverage
- Statement coverage

## Debugging Tests

### Run single test
```bash
npm test -- --testNamePattern="should login"
```

### Debug mode
```bash
node --inspect-brk node_modules/.bin/jest --runInBand
```

### Verbose output
```bash
npm test -- --verbose
```

## CI/CD Integration

Tests can be integrated into CI/CD pipelines:

```yaml
# Example GitHub Actions
- name: Run tests
  run: |
    cd backend
    npm install
    npm test
```

## Environment Variables

Tests use in-memory database, so no MongoDB connection string is needed. However, JWT secrets are still required:

```env
JWT_SECRET=test-secret-key
JWT_REFRESH_SECRET=test-refresh-secret-key
```

These can be set in `.env.test` or via environment variables.

## Next Steps

As you add new features, add corresponding tests:

1. **Phase 4:** Product management tests
2. **Phase 5:** Supplier & Purchase Order tests
3. **Phase 6:** Order & Stock Movement tests
4. **Phase 7:** Dashboard & Analytics tests

## Troubleshooting

### Tests failing with database connection errors
- Make sure `mongodb-memory-server` is installed
- Check that test setup is running correctly

### Tests timing out
- Increase timeout in `jest.config.js`
- Check for hanging database connections

### Type errors in tests
- Ensure TypeScript types are correct
- Check that test files match source file structure
