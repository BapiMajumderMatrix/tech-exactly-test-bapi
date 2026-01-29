import mongoose, { Schema, Document } from 'mongoose';
import { StockMovementType } from '../types';

export interface IStockMovement extends Document {
  tenantId: mongoose.Types.ObjectId;
  productId: mongoose.Types.ObjectId;
  variantSku: string;
  type: StockMovementType;
  quantity: number; // Positive for additions, negative for deductions
  previousStock: number;
  newStock: number;
  userId?: mongoose.Types.ObjectId;
  reason?: string;
  referenceId?: mongoose.Types.ObjectId; // Reference to Order or PurchaseOrder
  referenceType?: 'Order' | 'PurchaseOrder' | 'Adjustment';
  createdAt: Date;
}

const StockMovementSchema: Schema = new Schema(
  {
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Tenant',
      required: [true, 'Tenant ID is required'],
      index: true,
    },
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product ID is required'],
      index: true,
    },
    variantSku: {
      type: String,
      required: [true, 'Variant SKU is required'],
      index: true,
    },
    type: {
      type: String,
      enum: Object.values(StockMovementType),
      required: [true, 'Movement type is required'],
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
    },
    previousStock: {
      type: Number,
      required: [true, 'Previous stock is required'],
      min: [0, 'Previous stock cannot be negative'],
    },
    newStock: {
      type: Number,
      required: [true, 'New stock is required'],
      min: [0, 'New stock cannot be negative'],
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    reason: {
      type: String,
      trim: true,
      maxlength: [500, 'Reason cannot exceed 500 characters'],
    },
    referenceId: {
      type: Schema.Types.ObjectId,
    },
    referenceType: {
      type: String,
      enum: ['Order', 'PurchaseOrder', 'Adjustment'],
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

// Indexes for efficient queries
StockMovementSchema.index({ tenantId: 1, productId: 1, createdAt: -1 });
StockMovementSchema.index({ tenantId: 1, variantSku: 1, createdAt: -1 });
StockMovementSchema.index({ tenantId: 1, type: 1, createdAt: -1 });
StockMovementSchema.index({ tenantId: 1, createdAt: -1 });
StockMovementSchema.index({ referenceId: 1, referenceType: 1 });

const StockMovement = mongoose.model<IStockMovement>(
  'StockMovement',
  StockMovementSchema
);

export default StockMovement;
