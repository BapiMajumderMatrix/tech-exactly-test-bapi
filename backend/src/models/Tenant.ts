import mongoose, { Schema, Document } from 'mongoose';

export interface ITenant extends Document {
  name: string;
  settings?: {
    currency?: string;
    timezone?: string;
    lowStockThreshold?: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

const TenantSchema: Schema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'Tenant name is required'],
      trim: true,
      maxlength: [100, 'Tenant name cannot exceed 100 characters'],
    },
    settings: {
      currency: {
        type: String,
        default: 'USD',
        maxlength: [10, 'Currency code cannot exceed 10 characters'],
      },
      timezone: {
        type: String,
        default: 'UTC',
      },
      lowStockThreshold: {
        type: Number,
        default: 10,
        min: [0, 'Low stock threshold cannot be negative'],
      },
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
TenantSchema.index({ name: 1 });

const Tenant = mongoose.model<ITenant>('Tenant', TenantSchema);

export default Tenant;
