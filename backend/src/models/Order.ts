import mongoose, { Schema, Document } from 'mongoose';
import { OrderStatus } from '../types';

export interface IOrderItem {
  productId: mongoose.Types.ObjectId;
  variantSku: string;
  quantity: number;
  price: number;
}

export interface IOrder extends Document {
  tenantId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId; // User who created the order
  status: OrderStatus;
  items: IOrderItem[];
  totalAmount: number;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const OrderItemSchema: Schema = new Schema(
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
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
    },
  },
  { _id: false }
);

const OrderSchema: Schema = new Schema(
  {
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Tenant',
      required: [true, 'Tenant ID is required'],
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
    },
    status: {
      type: String,
      enum: Object.values(OrderStatus),
      required: [true, 'Status is required'],
      default: OrderStatus.PENDING,
      index: true,
    },
    items: {
      type: [OrderItemSchema],
      required: [true, 'At least one item is required'],
      validate: {
        validator: function (items: IOrderItem[]) {
          return items.length > 0;
        },
        message: 'Order must have at least one item',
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
  },
  {
    timestamps: true,
  }
);

// Indexes
OrderSchema.index({ tenantId: 1, status: 1 });
OrderSchema.index({ tenantId: 1, userId: 1 });
OrderSchema.index({ tenantId: 1, createdAt: -1 });
OrderSchema.index({ tenantId: 1, status: 1, createdAt: -1 });

// Calculate total amount before saving
OrderSchema.pre('save', function (this: IOrder, next) {
  // Always calculate totalAmount from items
  if (this.items && this.items.length > 0) {
    this.totalAmount = this.items.reduce(
      (total: number, item: IOrderItem) => total + item.quantity * item.price,
      0
    );
  } else {
    this.totalAmount = 0;
  }
  next();
});

const Order = mongoose.model<IOrder>('Order', OrderSchema);

export default Order;
