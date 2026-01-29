import mongoose, { Schema, Document } from 'mongoose';
import { PurchaseOrderStatus } from '../types';

export interface IPurchaseOrderItem {
  productId: mongoose.Types.ObjectId;
  variantSku: string;
  quantity: number;
  expectedPrice: number;
  receivedQuantity?: number;
  actualPrice?: number;
}

export interface IPurchaseOrder extends Document {
  tenantId: mongoose.Types.ObjectId;
  supplierId: mongoose.Types.ObjectId;
  status: PurchaseOrderStatus;
  items: IPurchaseOrderItem[];
  totalAmount: number;
  notes?: string;
  createdBy: mongoose.Types.ObjectId;
  receivedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const PurchaseOrderItemSchema: Schema = new Schema(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product ID is required'],
    },
    variantSku: {
      type: String,
      required: [true, 'Variant SKU is required'],
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [1, 'Quantity must be at least 1'],
    },
    expectedPrice: {
      type: Number,
      required: [true, 'Expected price is required'],
      min: [0, 'Expected price cannot be negative'],
    },
    receivedQuantity: {
      type: Number,
      min: [0, 'Received quantity cannot be negative'],
    },
    actualPrice: {
      type: Number,
      min: [0, 'Actual price cannot be negative'],
    },
  },
  { _id: false }
);

const PurchaseOrderSchema: Schema = new Schema(
  {
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Tenant',
      required: [true, 'Tenant ID is required'],
      index: true,
    },
    supplierId: {
      type: Schema.Types.ObjectId,
      ref: 'Supplier',
      required: [true, 'Supplier ID is required'],
    },
    status: {
      type: String,
      enum: Object.values(PurchaseOrderStatus),
      required: [true, 'Status is required'],
      default: PurchaseOrderStatus.DRAFT,
      index: true,
    },
    items: {
      type: [PurchaseOrderItemSchema],
      required: [true, 'At least one item is required'],
      validate: {
        validator: function (items: IPurchaseOrderItem[]) {
          return items.length > 0;
        },
        message: 'Purchase order must have at least one item',
      },
    },
    totalAmount: {
      type: Number,
      default: 0,
      min: [0, 'Total amount cannot be negative'],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Notes cannot exceed 1000 characters'],
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator user ID is required'],
    },
    receivedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
PurchaseOrderSchema.index({ tenantId: 1, status: 1 });
PurchaseOrderSchema.index({ tenantId: 1, supplierId: 1 });
PurchaseOrderSchema.index({ tenantId: 1, createdAt: -1 });
PurchaseOrderSchema.index({ tenantId: 1, status: 1, createdAt: -1 });

// Calculate total amount before saving
PurchaseOrderSchema.pre('save', function (this: IPurchaseOrder, next) {
  // Always calculate totalAmount from items
  if (this.items && this.items.length > 0) {
    this.totalAmount = this.items.reduce(
      (total: number, item: IPurchaseOrderItem) =>
        total + item.quantity * item.expectedPrice,
      0
    );
  } else {
    this.totalAmount = 0;
  }
  next();
});

const PurchaseOrder = mongoose.model<IPurchaseOrder>(
  'PurchaseOrder',
  PurchaseOrderSchema
);

export default PurchaseOrder;
