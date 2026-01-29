import mongoose, { Schema, Document } from 'mongoose';
import { ProductVariant } from '../types';

export interface IProduct extends Document {
  tenantId: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  category?: string;
  variants: ProductVariant[];
  createdAt: Date;
  updatedAt: Date;
}

const VariantSchema: Schema = new Schema(
  {
    sku: {
      type: String,
      required: [true, 'SKU is required'],
      trim: true,
    },
    attributes: {
      type: Map,
      of: String,
      required: [true, 'Variant attributes are required'],
    },
    stock: {
      type: Number,
      required: [true, 'Stock quantity is required'],
      min: [0, 'Stock cannot be negative'],
      default: 0,
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
    },
    cost: {
      type: Number,
      min: [0, 'Cost cannot be negative'],
    },
  },
  { _id: false }
);

const ProductSchema: Schema = new Schema(
  {
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Tenant',
      required: [true, 'Tenant ID is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: [200, 'Product name cannot exceed 200 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    category: {
      type: String,
      trim: true,
      maxlength: [100, 'Category cannot exceed 100 characters'],
      index: true,
    },
    variants: {
      type: [VariantSchema],
      required: [true, 'At least one variant is required'],
      validate: {
        validator: function (variants: ProductVariant[]) {
          return variants.length > 0;
        },
        message: 'Product must have at least one variant',
      },
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
ProductSchema.index({ tenantId: 1, name: 1 });
ProductSchema.index({ tenantId: 1, category: 1 });
ProductSchema.index({ tenantId: 1, createdAt: -1 });

// Compound index for variant SKU lookup
ProductSchema.index({ tenantId: 1, 'variants.sku': 1 });

// Method to find variant by SKU
ProductSchema.methods.findVariantBySku = function (sku: string): ProductVariant | undefined {
  return this.variants.find((v: ProductVariant) => v.sku === sku);
};

// Method to update variant stock atomically
ProductSchema.methods.updateVariantStock = function (
  sku: string,
  quantity: number
): boolean {
  const variant = this.variants.find((v: ProductVariant) => v.sku === sku);
  if (!variant) {
    return false;
  }
  const newStock = variant.stock + quantity;
  if (newStock < 0) {
    return false; // Prevent negative stock
  }
  variant.stock = newStock;
  return true;
};

const Product = mongoose.model<IProduct>('Product', ProductSchema);

export default Product;
