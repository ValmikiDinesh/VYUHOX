import React, { useEffect, useState } from 'react';
import { Users, UserPlus, Trash2, Shield, CheckCircle2, AlertCircle, Mail, XCircle } from 'lucide-react';
import { api } from '../../services/api';

const ROLE_LABELS = {
  owner: 'Owner',
  admin: 'Admin',
  manager: 'Manager',
  sdr: 'SDR',
  analyst: 'Analyst',
  viewer: 'Viewer',
};

export default function TeamManagementPanel({ activeWorkspace, currentUser }) {
  const workspaceId = activeWorkspace?._id;
  const [members, setMembers] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [invitableRoles, setInvitableRoles] = useState(['admin', 'manager', 'sdr', 'analyst', 'viewer']);
  const [roleMatrix, setRoleMatrix] = useState({});
  const [loading, setLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState('sdr');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const activePermissions = activeWorkspace?.permissions || currentUser?.permissions || [];
  const canManageTeam =
    currentUser?.role === 'superadmin' ||
    activeWorkspace?.membershipRole === 'owner' ||
    activeWorkspace?.membershipRole === 'admin' ||
    activePermissions.includes('team:manage');

  const loadData = async () => {
    if (!workspaceId) return;
    setLoading(true);
    try {
      const [mRes, iRes] = await Promise.all([
        api.getWorkspaceMembers(workspaceId),
        api.getWorkspaceInvitations(workspaceId),
      ]);
      if (mRes?.success) {
        setMembers(mRes.members || []);
        if (mRes.invitableRoles) setInvitableRoles(mRes.invitableRoles);
        if (mRes.rolePermissions) setRoleMatrix(mRes.rolePermissions);
      }
      if (iRes?.success) {
        setInvitations(iRes.invitations || []);
      }
    } catch {
      setErr('Failed to load team directory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [workspaceId]);

  const handleInvite = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    setSubmitting(true);
    try {
      const res = await api.inviteWorkspaceMember(workspaceId, {
        email: inviteEmail.trim(),
        name: inviteName.trim(),
        role: inviteRole,
      });
      if (res.success) {
        setMsg(res.message || 'Invitation sent.');
        setInviteEmail('');
        setInviteName('');
        await loadData();
      } else {
        setErr(res.message || 'Failed to send invite.');
      }
    } catch {
      setErr('Network error sending invitation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRoleChange = async (memberId, nextRole) => {
    setMsg('');
    setErr('');
    const res = await api.updateMemberRole(workspaceId, memberId, nextRole);
    if (res.success) {
      setMsg(res.message || 'Role updated.');
      await loadData();
    } else {
      setErr(res.message || 'Could not update role.');
    }
  };

  const handleRemoveMember = async (memberId) => {
    setMsg('');
    setErr('');
    const res = await api.removeWorkspaceMember(workspaceId, memberId);
    if (res.success) {
      setMsg('Team member removed.');
      await loadData();
    } else {
      setErr(res.message || 'Could not remove member.');
    }
  };

  const handleRevokeInvite = async (inviteId) => {
    setMsg('');
    setErr('');
    const res = await api.revokeWorkspaceInvitation(workspaceId, inviteId);
    if (res.success) {
      setMsg('Invitation revoked.');
      await loadData();
    } else {
      setErr(res.message || 'Could not revoke invitation.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {msg && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '10px', background: 'var(--vy-accent-soft)', border: '1px solid var(--vy-border-accent)', color: 'var(--vy-status-live)', fontSize: '12px' }}>
          <CheckCircle2 size={15} /> {msg}
        </div>
      )}
      {err && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '10px', background: 'rgba(229,72,77,0.12)', border: '1px solid rgba(229,72,77,0.35)', color: 'var(--vy-status-danger)', fontSize: '12px' }}>
          <AlertCircle size={15} /> {err}
        </div>
      )}

      {/* Invite Form */}
      {canManageTeam && (
        <form onSubmit={handleInvite} style={{ padding: '16px', borderRadius: '12px', border: '1px solid var(--vy-border-subtle)', background: 'var(--vy-bg-surface)', display: 'grid', gridTemplateColumns: '1.2fr 1.6fr 1fr auto', gap: '10px', alignItems: 'end' }}>
          <div>
            <label style={labelStyle}>Full Name</label>
            <input value={inviteName} onChange={(e) => setInviteName(e.target.value)} placeholder="Alex Rivera" style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>Work Email *</label>
            <input type="email" required value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="alex@company.com" style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>Role</label>
            <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value)} style={inputStyle}>
              {invitableRoles.map((r) => (
                <option key={r} value={r}>{ROLE_LABELS[r] || r}</option>
              ))}
            </select>
          </div>
          <button type="submit" disabled={submitting} style={primaryBtnStyle}>
            <UserPlus size={14} /> {submitting ? 'Inviting...' : 'Invite'}
          </button>
        </form>
      )}

      {/* Members Table */}
      <div style={{ padding: '16px', borderRadius: '12px', border: '1px solid var(--vy-border-subtle)', background: 'var(--vy-bg-surface)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', fontSize: '13px', fontWeight: 700 }}>
          <Users size={16} style={{ color: 'var(--vy-accent-primary)' }} /> Active Members ({members.length})
        </div>
        {loading ? (
          <div style={{ fontSize: '12px', color: 'var(--vy-text-secondary)' }}>Loading members...</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {members.map((m) => (
              <div key={m.id} style={{ display: 'grid', gridTemplateColumns: '2fr 2fr 1fr auto', gap: '10px', alignItems: 'center', padding: '10px 12px', borderRadius: '8px', background: 'var(--vy-bg-input)', border: '1px solid var(--vy-border-subtle)', fontSize: '12px' }}>
                <div style={{ fontWeight: 600, color: 'var(--vy-text-primary)' }}>{m.name}</div>
                <div style={{ color: 'var(--vy-text-secondary)' }}>{m.email}</div>
                <div>
                  {m.isOwner || !canManageTeam ? (
                    <span style={{ padding: '3px 8px', borderRadius: '6px', background: 'var(--vy-accent-soft)', color: 'var(--vy-accent-hi)', fontWeight: 700, fontSize: '11px' }}>
                      {ROLE_LABELS[m.role] || m.role}
                    </span>
                  ) : (
                    <select
                      value={m.role}
                      onChange={(e) => handleRoleChange(m.id, e.target.value)}
                      style={{ ...inputStyle, padding: '5px 8px', fontSize: '11px' }}
                    >
                      {invitableRoles.map((r) => (
                        <option key={r} value={r}>{ROLE_LABELS[r] || r}</option>
                      ))}
                    </select>
                  )}
                </div>
                <div>
                  {!m.isOwner && canManageTeam && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(m.id)}
                      title="Remove member"
                      style={{ padding: '6px', borderRadius: '6px', border: '1px solid var(--vy-border-subtle)', background: 'transparent', color: 'var(--vy-status-danger)', cursor: 'pointer' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pending Invitations */}
      <div style={{ padding: '16px', borderRadius: '12px', border: '1px solid var(--vy-border-subtle)', background: 'var(--vy-bg-surface)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', fontSize: '13px', fontWeight: 700 }}>
          <Mail size={16} style={{ color: 'var(--vy-accent-primary)' }} /> Invitations ({invitations.length})
        </div>
        {invitations.length === 0 ? (
          <div style={{ fontSize: '12px', color: 'var(--vy-text-secondary)' }}>No invitations issued yet.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {invitations.map((inv) => (
              <div key={inv._id} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: '10px', alignItems: 'center', padding: '10px 12px', borderRadius: '8px', background: 'var(--vy-bg-input)', border: '1px solid var(--vy-border-subtle)', fontSize: '12px' }}>
                <div>
                  <span style={{ fontWeight: 600 }}>{inv.email}</span>
                  {inv.name ? <span style={{ color: 'var(--vy-text-secondary)' }}> ({inv.name})</span> : null}
                </div>
                <div style={{ color: 'var(--vy-text-secondary)' }}>{ROLE_LABELS[inv.role] || inv.role}</div>
                <div style={{ fontSize: '11px', fontWeight: 700, color: inv.status === 'ACCEPTED' ? 'var(--vy-status-live)' : inv.status === 'PENDING' ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)' }}>
                  {inv.status}
                </div>
                <div>
                  {inv.status === 'PENDING' && canManageTeam && (
                    <button
                      type="button"
                      onClick={() => handleRevokeInvite(inv._id)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '5px 8px', borderRadius: '6px', border: '1px solid var(--vy-border-subtle)', background: 'transparent', color: 'var(--vy-status-danger)', fontSize: '11px', cursor: 'pointer' }}
                    >
                      <XCircle size={12} /> Revoke
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Role Permissions Matrix */}
      {Object.keys(roleMatrix).length > 0 && (
        <div style={{ padding: '16px', borderRadius: '12px', border: '1px solid var(--vy-border-subtle)', background: 'var(--vy-bg-surface)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', fontSize: '13px', fontWeight: 700 }}>
            <Shield size={16} style={{ color: 'var(--vy-accent-primary)' }} /> Role Permissions Matrix
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
            {Object.entries(roleMatrix).map(([role, perms]) => (
              <div key={role} style={{ padding: '10px', borderRadius: '8px', background: 'var(--vy-bg-input)', border: '1px solid var(--vy-border-subtle)' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--vy-accent-hi)', marginBottom: '6px' }}>{ROLE_LABELS[role] || role}</div>
                <div style={{ fontSize: '10px', color: 'var(--vy-text-secondary)', lineHeight: 1.5 }}>
                  {perms.join(' • ')}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const labelStyle = {
  display: 'block',
  fontSize: '11px',
  fontWeight: 600,
  color: 'var(--vy-text-secondary)',
  marginBottom: '5px',
};

const inputStyle = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '8px 10px',
  borderRadius: '8px',
  border: '1px solid var(--vy-border-subtle)',
  background: 'var(--vy-bg-input)',
  color: 'var(--vy-text-primary)',
  fontSize: '12px',
};

const primaryBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '9px 14px',
  borderRadius: '8px',
  border: 'none',
  background: 'var(--vy-accent-primary)',
  color: '#052217',
  fontSize: '12px',
  fontWeight: 700,
  cursor: 'pointer',
};
