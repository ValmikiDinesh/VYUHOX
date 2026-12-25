import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    mobileNumber: {
      type: String,
      trim: true,
      default: '',
    },
    companyName: {
      type: String,
      trim: true,
      default: '',
    },
    role: {
      type: String,
      enum: ['superadmin', 'workspace_owner', 'member'],
      default: 'workspace_owner',
    },
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
    isPrimarySuperAdmin: {
      type: Boolean,
      default: false,
    },
    setupTokenHash: {
      type: String,
      default: null,
      index: true,
      sparse: true,
    },
    setupTokenExpires: {
      type: Date,
      default: null,
    },
    setupCompletedAt: {
      type: Date,
      default: null,
    },
    resetPasswordTokenHash: {
      type: String,
      default: null,
      index: true,
      sparse: true,
    },
    resetPasswordExpires: {
      type: Date,
      default: null,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    lastLogoutAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Database constraint: Exactly one Primary Super Admin can exist across the entire platform
userSchema.index(
  { isPrimarySuperAdmin: 1 },
  { unique: true, partialFilterExpression: { isPrimarySuperAdmin: true } }
);

// Method to verify password (strictly case-sensitive)
userSchema.methods.comparePassword = async function (password) {
  return bcrypt.compare(password, this.passwordHash);
};

export const User = mongoose.model('User', userSchema);
