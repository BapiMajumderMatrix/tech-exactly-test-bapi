import mongoose from 'mongoose';
import { Product, StockMovement } from '../models';
import { StockMovementType } from '../types';
import { CustomError } from '../middleware/errorHandler';
import { socketEmitter } from '../socket/eventEmitter';

/**
 * Update stock for a variant atomically
 * Returns the updated product or throws error
 */
export const updateVariantStock = async (
  tenantId: string,
  productId: string,
  variantSku: string,
  quantity: number,
  movementType: StockMovementType,
  userId?: string,
  reason?: string,
  referenceId?: string,
  referenceType?: 'Order' | 'PurchaseOrder' | 'Adjustment'
): Promise<{ product: any; movement: any }> => {
  // Try with transaction first, fallback to non-transactional if it fails
  const useTransaction = process.env.NODE_ENV !== 'test';
  
  if (useTransaction) {
    const session = await mongoose.startSession();
    
    try {
      session.startTransaction();

      // Find product with tenant isolation
      const product = await Product.findOne({
        _id: productId,
        tenantId,
      }).session(session);

      if (!product) {
        throw new CustomError('Product not found', 404);
      }

      // Find variant
      const variant = product.variants.find((v: any) => v.sku === variantSku);
      if (!variant) {
        throw new CustomError('Variant not found', 404);
      }

      // Calculate new stock
      const previousStock = variant.stock;
      const newStock = previousStock + quantity;

      // Validate stock doesn't go negative (except for adjustments which can be set directly)
      if (newStock < 0 && movementType !== StockMovementType.ADJUSTMENT) {
        throw new CustomError(
          `Insufficient stock. Available: ${previousStock}, Requested: ${Math.abs(quantity)}`,
          400
        );
      }

      // Update variant stock atomically with session
      const updateResult = await Product.updateOne(
        {
          _id: productId,
          tenantId,
          'variants.sku': variantSku,
          // For non-adjustments, ensure we have enough stock
          ...(movementType !== StockMovementType.ADJUSTMENT && {
            'variants.stock': { $gte: Math.abs(quantity) },
          }),
        },
        {
          $inc: { 'variants.$.stock': quantity },
        },
        { session }
      );

      if (updateResult.matchedCount === 0) {
        throw new CustomError(
          movementType === StockMovementType.ADJUSTMENT
            ? 'Product or variant not found'
            : 'Insufficient stock or variant not found',
          400
        );
      }

      // Create stock movement record with session
      const movement = new StockMovement({
        tenantId,
        productId,
        variantSku,
        type: movementType,
        quantity,
        previousStock,
        newStock: newStock < 0 ? 0 : newStock,
        userId,
        reason,
        referenceId,
        referenceType,
      });
      await movement.save({ session });

      await session.commitTransaction();

      // Fetch updated product
      const updatedProduct = await Product.findById(productId);
      return {
        product: updatedProduct,
        movement,
      };
    } catch (error: any) {
      try {
        await session.abortTransaction();
      } catch (abortError) {
        // Ignore abort errors
      }
      // Re-throw CustomError as-is, wrap others
      if (error instanceof CustomError) {
        throw error;
      }
      throw new CustomError(
        error?.message || 'Failed to update stock',
        500
      );
    } finally {
      try {
        await session.endSession();
      } catch (endError) {
        // Ignore session end errors
      }
    }
  } else {
    // Non-transactional fallback for test environments
    // Find product
    const product = await Product.findOne({
      _id: productId,
      tenantId,
    });

    if (!product) {
      throw new CustomError('Product not found', 404);
    }

    // Find variant
    const variant = product.variants.find((v: any) => v.sku === variantSku);
    if (!variant) {
      throw new CustomError('Variant not found', 404);
    }

    // Calculate new stock
    const previousStock = variant.stock;
    const newStock = previousStock + quantity;

    // Validate stock doesn't go negative
    if (newStock < 0 && movementType !== StockMovementType.ADJUSTMENT) {
      throw new CustomError(
        `Insufficient stock. Available: ${previousStock}, Requested: ${Math.abs(quantity)}`,
        400
      );
    }

    // Update variant stock atomically
    const updateResult = await Product.updateOne(
      {
        _id: productId,
        tenantId,
        'variants.sku': variantSku,
        ...(movementType !== StockMovementType.ADJUSTMENT && {
          'variants.stock': { $gte: Math.abs(quantity) },
        }),
      },
      {
        $inc: { 'variants.$.stock': quantity },
      }
    );

    if (updateResult.matchedCount === 0) {
      throw new CustomError(
        movementType === StockMovementType.ADJUSTMENT
          ? 'Product or variant not found'
          : 'Insufficient stock or variant not found',
        400
      );
    }

    // Create stock movement record
    const movement = await StockMovement.create({
      tenantId,
      productId,
      variantSku,
      type: movementType,
      quantity,
      previousStock,
      newStock: newStock < 0 ? 0 : newStock,
      userId,
      reason,
      referenceId,
      referenceType,
    });

    // Fetch updated product
    const updatedProduct = await Product.findById(productId);
    
    // Emit socket event for stock update (only in non-test environments)
    if (process.env.NODE_ENV !== 'test') {
      try {
        socketEmitter.emitStockUpdate(tenantId, {
          productId: productId.toString(),
          variantSku,
          previousStock,
          newStock: newStock < 0 ? 0 : newStock,
          movementType,
        });
      } catch (socketError) {
        // Don't fail the operation if socket emit fails
        console.error('Failed to emit stock update event:', socketError);
      }
    }
    
    return {
      product: updatedProduct,
      movement,
    };
  }
};

/**
 * Adjust stock to a specific value
 */
export const adjustVariantStock = async (
  tenantId: string,
  productId: string,
  variantSku: string,
  newStock: number,
  userId?: string,
  reason?: string
): Promise<{ product: any; movement: any }> => {
  // Try with transaction first, fallback to non-transactional if it fails
  const useTransaction = process.env.NODE_ENV !== 'test';
  
  if (useTransaction) {
    const session = await mongoose.startSession();
    
    try {
      session.startTransaction();

      // Find product
      const product = await Product.findOne({
        _id: productId,
        tenantId,
      }).session(session);

      if (!product) {
        throw new CustomError('Product not found', 404);
      }

      const variant = product.variants.find((v: any) => v.sku === variantSku);
      if (!variant) {
        throw new CustomError('Variant not found', 404);
      }

      const previousStock = variant.stock;
      const quantity = newStock - previousStock;

      if (quantity === 0) {
        await session.abortTransaction();
        return { product, movement: null };
      }

      // Update stock
      await Product.updateOne(
        {
          _id: productId,
          tenantId,
          'variants.sku': variantSku,
        },
        {
          $set: { 'variants.$.stock': newStock },
        },
        { session }
      );

      // Create movement record
      const movement = new StockMovement({
        tenantId,
        productId,
        variantSku,
        type: StockMovementType.ADJUSTMENT,
        quantity,
        previousStock,
        newStock,
        userId,
        reason,
        referenceType: 'Adjustment',
      });
      await movement.save({ session });

      await session.commitTransaction();

      const updatedProduct = await Product.findById(productId);
      return {
        product: updatedProduct,
        movement,
      };
    } catch (error: any) {
      try {
        await session.abortTransaction();
      } catch (abortError) {
        // Ignore abort errors
      }
      // Re-throw CustomError as-is, wrap others
      if (error instanceof CustomError) {
        throw error;
      }
      throw new CustomError(
        error?.message || 'Failed to adjust stock',
        500
      );
    } finally {
      try {
        await session.endSession();
      } catch (endError) {
        // Ignore session end errors
      }
    }
  } else {
    // Non-transactional fallback for test environments
    const product = await Product.findOne({
      _id: productId,
      tenantId,
    });

    if (!product) {
      throw new CustomError('Product not found', 404);
    }

    const variant = product.variants.find((v: any) => v.sku === variantSku);
    if (!variant) {
      throw new CustomError('Variant not found', 404);
    }

    const previousStock = variant.stock;
    const quantity = newStock - previousStock;

    if (quantity === 0) {
      return { product, movement: null };
    }

    // Update stock
    await Product.updateOne(
      {
        _id: productId,
        tenantId,
        'variants.sku': variantSku,
      },
      {
        $set: { 'variants.$.stock': newStock },
      }
    );

    // Create movement record
    const movement = await StockMovement.create({
      tenantId,
      productId,
      variantSku,
      type: StockMovementType.ADJUSTMENT,
      quantity,
      previousStock,
      newStock,
      userId,
      reason,
      referenceType: 'Adjustment',
    });

    const updatedProduct = await Product.findById(productId);
    return {
      product: updatedProduct,
      movement,
    };
  }
};
