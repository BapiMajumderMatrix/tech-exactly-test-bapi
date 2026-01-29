import { Response, NextFunction } from 'express';
import { AuthenticatedRequest, UserRole } from '../types';
import { CustomError } from './errorHandler';

/**
 * Role-Based Access Control Middleware
 * Checks if user has required role(s)
 */
export const requireRole = (...allowedRoles: UserRole[]) => {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new CustomError('Authentication required', 401);
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw new CustomError(
        `Access denied. Required role: ${allowedRoles.join(' or ')}`,
        403
      );
    }

    next();
  };
};

/**
 * Require Owner role
 */
export const requireOwner = requireRole(UserRole.OWNER);

/**
 * Require Owner or Manager role
 */
export const requireOwnerOrManager = requireRole(UserRole.OWNER, UserRole.MANAGER);

/**
 * Require any authenticated user (Owner, Manager, or Staff)
 */
export const requireAnyRole = requireRole(
  UserRole.OWNER,
  UserRole.MANAGER,
  UserRole.STAFF
);

/**
 * Permission helpers for fine-grained control
 */
export const canManageTenant = (userRole: UserRole): boolean => {
  return userRole === UserRole.OWNER;
};

export const canManageUsers = (userRole: UserRole): boolean => {
  return userRole === UserRole.OWNER || userRole === UserRole.MANAGER;
};

export const canManageProducts = (userRole: UserRole): boolean => {
  return userRole === UserRole.OWNER || userRole === UserRole.MANAGER;
};

export const canCreateOrders = (_userRole: UserRole): boolean => {
  return true; // All roles can create orders
};

export const canViewReports = (): boolean => {
  return true; // All roles can view reports for now
};
