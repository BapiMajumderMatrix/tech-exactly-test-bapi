import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../types';

/**
 * Middleware to extract tenantId from authenticated user and attach to request
 * This ensures all subsequent queries are tenant-scoped
 */
export const tenantMiddleware = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  if (!req.user || !req.user.tenantId) {
    res.status(401).json({ error: 'Unauthorized: No tenant context' });
    return;
  }

  // Attach tenantId to request for easy access in controllers
  req.tenantId = req.user.tenantId;
  next();
};

/**
 * Helper function to ensure tenantId is included in query filters
 * Use this in all database queries to prevent data leakage
 */
export const addTenantFilter = (
  tenantId: string,
  query: Record<string, any> = {}
): Record<string, any> => {
  return {
    ...query,
    tenantId,
  };
};

/**
 * Middleware to validate that user can only access their own tenant's data
 * This is a safety check - should be used in addition to tenantMiddleware
 */
export const validateTenantAccess = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  const requestedTenantId = req.params.tenantId || req.body.tenantId;

  if (requestedTenantId && requestedTenantId !== req.user?.tenantId) {
    res.status(403).json({
      error: 'Forbidden: Cannot access other tenant data',
    });
    return;
  }

  next();
};
