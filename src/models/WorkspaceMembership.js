import mongoose from 'mongoose';

/**
 * Granular RBAC Permission Matrix per Workspace Membership Role.
 * Super Admin always holds all permissions globally.
 */
export const ROLE_PERMISSIONS = {
  owner: [
    'workspace:read',
    'workspace:write',
    'workspace:delete',
    'team:read',
    'team:manage',
    'billing:read',
    'billing:manage',
    'profile:read',
    'profile:write',
    'leads:read',
    'leads:write',
    'leads:delete',
    'campaigns:read',
    'campaigns:write',
    'analytics:read',
    'settings:manage',
  ],
  admin: [
    'workspace:read',
    'workspace:write',
    'team:read',
    'team:manage',
    'billing:read',
    'profile:read',
    'profile:write',
    'leads:read',
    'leads:write',
    'leads:delete',
    'campaigns:read',
    'campaigns:write',
    'analytics:read',
    'settings:manage',
  ],
  manager: [
    'workspace:read',
    'team:read',
    'profile:read',
    'profile:write',
    'leads:read',
    'leads:write',
    'campaigns:read',
    'campaigns:write',
    'analytics:read',
  ],
  sdr: [
    'workspace:read',
    'team:read',
    'profile:read',
    'leads:read',
    'leads:write',
    'campaigns:read',
  ],
  analyst: [
    'workspace:read',
    'team:read',
    'profile:read',
    'leads:read',
    'campaigns:read',
    'analytics:read',
  ],
  viewer: [
    'workspace:read',
    'team:read',
    'profile:read',
    'leads:read',
    'campaigns:read',
    'analytics:read',
  ],
};

export const VALID_MEMBERSHIP_ROLES = Object.keys(ROLE_PERMISSIONS);
export const INVITABLE_ROLES = VALID_MEMBERSHIP_ROLES.filter((r) => r !== 'owner');

const workspaceMembershipSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: '',
    },
    role: {
      type: String,
      enum: VALID_MEMBERSHIP_ROLES,
      default: 'viewer',
      required: true,
    },
    permissions: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'SUSPENDED'],
      default: 'ACTIVE',
      index: true,
    },
    invitedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

workspaceMembershipSchema.index({ workspaceId: 1, userId: 1 }, { unique: true });

workspaceMembershipSchema.pre('save', function (next) {
  if (!Array.isArray(this.permissions) || this.permissions.length === 0 || this.isModified('role')) {
    this.permissions = ROLE_PERMISSIONS[this.role] ? [...ROLE_PERMISSIONS[this.role]] : [];
  }
  next();
});

export function getEffectivePermissions(role, customPermissions = []) {
  const base = ROLE_PERMISSIONS[role] || [];
  if (!Array.isArray(customPermissions) || customPermissions.length === 0) {
    return [...base];
  }
  return Array.from(new Set([...base, ...customPermissions]));
}

export const WorkspaceMembership = mongoose.model('WorkspaceMembership', workspaceMembershipSchema);
export default WorkspaceMembership;
