import { Response } from 'express';
import { AuthenticatedRequest } from '../types';
import { User, Tenant } from '../models';
import { generateTokens, verifyRefreshToken } from '../utils/jwt';
import { CustomError } from '../middleware/errorHandler';
import { asyncHandler } from '../middleware/errorHandler';
import { UserRole } from '../types';

/** Extract tenant ID as string whether populated (object with _id) or ObjectId */
function getTenantIdString(tenantId: any): string {
  if (!tenantId) return '';
  if (typeof tenantId === 'string') return tenantId;
  if (tenantId._id) return tenantId._id.toString();
  return tenantId.toString();
}

/**
 * Register a new user
 */
export const register = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const { email, password, firstName, lastName, role, tenantName } = req.body;

    let tenantId: string;
    let tenant: any;

    // If authenticated user is creating (within existing tenant)
    if (req.user) {
      tenantId = req.user.tenantId;
      tenant = await Tenant.findById(tenantId);
      if (!tenant) {
        throw new CustomError('Tenant not found', 404);
      }
    } else {
      // New registration - create or find tenant by name
      if (!tenantName || !tenantName.trim()) {
        throw new CustomError('Organization name is required', 400);
      }

      // Check if tenant with this name already exists
      tenant = await Tenant.findOne({ name: tenantName.trim() });

      if (tenant) {
        // Tenant exists
        tenantId = tenant._id.toString();
      } else {
        // Create new tenant
        tenant = await Tenant.create({
          name: tenantName.trim(),
          settings: {
            currency: 'USD',
            timezone: 'UTC',
            lowStockThreshold: 10,
          },
        });
        tenantId = tenant._id.toString();
      }
    }

    // Check if user already exists in this tenant
    const existingUser = await User.findOne({
      tenantId,
      email: email.toLowerCase(),
    });

    if (existingUser) {
      throw new CustomError('User with this email already exists in this organization', 409);
    }

    // Determine user role
    // If authenticated user is creating, they can assign role
    // If new tenant (no users yet), first user becomes Owner
    // Otherwise, default to Staff
    const userCount = await User.countDocuments({ tenantId });
    const userRole = role || (userCount === 0 ? UserRole.OWNER : UserRole.STAFF);

    // If authenticated user is creating, check permissions
    if (req.user) {
      // Only Owner and Manager can create users
      if (req.user.role !== UserRole.OWNER && req.user.role !== UserRole.MANAGER) {
        throw new CustomError('Insufficient permissions to create users', 403);
      }
      // Only Owner can create Owner/Manager users
      if (
        (userRole === UserRole.OWNER || userRole === UserRole.MANAGER) &&
        req.user.role !== UserRole.OWNER
      ) {
        throw new CustomError('Only owners can create owner/manager users', 403);
      }
    }

    // Create user
    const user = await User.create({
      tenantId,
      email: email.toLowerCase(),
      password,
      firstName,
      lastName,
      role: userRole,
    });

    // Populate tenant to get name (before building response)
    await user.populate('tenantId', 'name');

    const tenantIdStr = getTenantIdString(user.tenantId);
    const tenantNameStr = (user.tenantId as any)?.name ?? tenant.name;

    // Generate tokens (must use string ID, not populated object)
    const tokens = generateTokens({
      userId: user._id.toString(),
      tenantId: tenantIdStr,
      email: user.email,
      role: user.role,
    });

    // Return user (without password) and tokens - tenantId must be string for frontend
    res.status(201).json({
      success: true,
      data: {
        user: {
          id: user._id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          tenantId: tenantIdStr,
          tenantName: tenantNameStr,
        },
        tokens,
      },
    });
  }
);

/**
 * Login user
 */
export const login = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const { email, password } = req.body;

    // Find user by email (password will be selected)
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

    if (!user) {
      throw new CustomError('Invalid email or password', 401);
    }

    // Check if user is active
    if (!user.isActive) {
      throw new CustomError('Account is deactivated', 403);
    }

    // Verify password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      throw new CustomError('Invalid email or password', 401);
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Populate tenant to get name
    await user.populate('tenantId', 'name');

    const tenantIdStr = getTenantIdString(user.tenantId);
    const tenantNameStr = (user.tenantId as any)?.name;

    // Generate tokens (must use string ID, not populated object)
    const tokens = generateTokens({
      userId: user._id.toString(),
      tenantId: tenantIdStr,
      email: user.email,
      role: user.role,
    });

    // Return user (without password) and tokens - tenantId must be string for frontend
    res.json({
      success: true,
      data: {
        user: {
          id: user._id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          tenantId: tenantIdStr,
          tenantName: tenantNameStr,
        },
        tokens,
      },
    });
  }
);

/**
 * Refresh access token
 */
export const refreshToken = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      throw new CustomError('Refresh token is required', 400);
    }

    // Verify refresh token
    let decoded;
    try {
      decoded = verifyRefreshToken(refreshToken);
    } catch (error) {
      throw new CustomError('Invalid or expired refresh token', 401);
    }

    // Find user
    const user = await User.findById(decoded.userId);
    if (!user || !user.isActive) {
      throw new CustomError('User not found or inactive', 401);
    }

    // Generate new access token
    const tokens = generateTokens({
      userId: user._id.toString(),
      tenantId: user.tenantId.toString(),
      email: user.email,
      role: user.role,
    });

    res.json({
      success: true,
      data: {
        tokens,
      },
    });
  }
);

/**
 * Get current user info
 */
export const getMe = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) {
      throw new CustomError('Authentication required', 401);
    }

    const user = await User.findById(req.user.userId).populate('tenantId', 'name');
    if (!user) {
      throw new CustomError('User not found', 404);
    }

    const tenantIdStr = getTenantIdString(user.tenantId);
    const tenantNameStr = (user.tenantId as any)?.name;

    res.json({
      success: true,
      data: {
        user: {
          id: user._id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          tenantId: tenantIdStr,
          tenantName: tenantNameStr,
          isActive: user.isActive,
          lastLogin: user.lastLogin,
          createdAt: user.createdAt,
        },
      },
    });
  }
);
