import React, { useEffect, useState } from 'react';
import { Users, CheckCircle2, AlertCircle, ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { api } from '../../services/api';
import { authStorage } from '../../services/authStorage';
import { SovereignShaderBackdrop } from '../../components/visuals/SovereignShaderBackdrop';
import { SpotlightCard } from '../../components/visuals/SpotlightCard';
import { MagneticButton } from '../../components/visuals/MagneticButton';
import VyuhaBrandMark from '../../components/ui/VyuhaBrandMark';
import { renderSafeIcon } from '../../components/ui/renderSafeIcon';

export default function AcceptInvite({ onAccepted, onBackToLanding, onNavigateAuth }) {
  const [token] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('token') || '';
    } catch {
      return '';
    }
  });
  const [preview, setPreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(true);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) {
      setError('Missing invitation token.');
      setLoadingPreview(false);
      return;
    }
    let mounted = true;
    (async () => {
      try {
        const res = await api.previewWorkspaceInvitation(token);
        if (!mounted) return;
        if (res.success && res.invitation) {
          setPreview(res.invitation);
          setName(res.invitation.name || '');
        } else {
          setError(res.message || 'Invitation is invalid or expired.');
        }
      } catch {
        if (mounted) setError('Unable to verify invitation right now.');
      } finally {
        if (mounted) setLoadingPreview(false);
      }
    })();
    return () => { mounted = false; };
  }, [token]);

  const handleAccept = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.acceptWorkspaceInvitation({
        token,
        name: name.trim(),
        password,
      });
      if (res.success && res.token) {
        authStorage.setSession({
          token: res.token,
          user: res.user,
          workspace: res.workspace,
          portal: 'client',
        });
        if (onAccepted) {
          onAccepted(res.user, res.workspace);
        }
      } else {
        setError(res.message || 'Failed to accept invitation.');
      }
    } catch {
      setError('Network error accepting invitation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', background: 'var(--vy-bg-canvas)', color: 'var(--vy-text-primary)' }}>
      <SovereignShaderBackdrop />
      <div style={{ position: 'relative', zIndex: 2, width: '100%', maxWidth: '460px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <VyuhaBrandMark size={28} />
          <button
            type="button"
            onClick={onBackToLanding}
            style={{ background: 'transparent', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '12px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            {renderSafeIcon(ArrowLeft, { size: 14 })} Back
          </button>
        </div>

        <SpotlightCard style={{ padding: '28px', borderRadius: '18px', border: '1px solid var(--vy-border-subtle)', background: 'var(--vy-bg-surface)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            {renderSafeIcon(Users, { size: 20, style: { color: 'var(--vy-accent-primary)' } })}
            <h1 style={{ fontSize: '1.25rem', fontWeight: 700, margin: 0 }}>Join Workspace Team</h1>
          </div>

          {loadingPreview ? (
            <p style={{ fontSize: '13px', color: 'var(--vy-text-secondary)' }}>Verifying invitation...</p>
          ) : error && !preview ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px', borderRadius: '10px', background: 'rgba(229,72,77,0.12)', border: '1px solid rgba(229,72,77,0.35)', color: 'var(--vy-status-danger)', fontSize: '13px' }}>
                {renderSafeIcon(AlertCircle, { size: 16 })}
                <span>{error}</span>
              </div>
              <MagneticButton variant="secondary" onClick={() => onNavigateAuth?.('signin')} style={{ width: '100%', padding: '10px' }}>
                Go to Sign In
              </MagneticButton>
            </div>
          ) : (
            <>
              <div style={{ padding: '12px', borderRadius: '10px', background: 'var(--vy-accent-soft)', border: '1px solid var(--vy-border-accent)', marginBottom: '18px', fontSize: '13px' }}>
                <div style={{ fontWeight: 700, color: 'var(--vy-text-primary)' }}>{preview?.workspaceName}</div>
                <div style={{ color: 'var(--vy-text-secondary)', fontSize: '12px', marginTop: '4px' }}>
                  Invited email: <strong>{preview?.email}</strong> • Role: <strong style={{ textTransform: 'uppercase' }}>{preview?.role}</strong>
                </div>
              </div>

              {error && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '10px', background: 'rgba(229,72,77,0.12)', border: '1px solid rgba(229,72,77,0.35)', color: 'var(--vy-status-danger)', fontSize: '12px', marginBottom: '14px' }}>
                  {renderSafeIcon(AlertCircle, { size: 16 })}
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleAccept} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {!preview?.accountExists && (
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--vy-text-secondary)', marginBottom: '6px' }}>
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your full name"
                      style={{ width: '100%', boxSizing: 'border-box' }}
                    />
                  </div>
                )}

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--vy-text-secondary)', marginBottom: '6px' }}>
                    {preview?.accountExists ? 'Confirm Your Existing Password' : 'Create Account Password'}
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={preview?.accountExists ? 'Enter your account password' : 'Min 8 chars, upper, lower & number'}
                    style={{ width: '100%', boxSizing: 'border-box' }}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: 'var(--vy-text-secondary)' }}>
                  {renderSafeIcon(ShieldCheck, { size: 14, style: { color: 'var(--vy-status-live)' } })}
                  <span>Workspace access is strictly scoped by your assigned role.</span>
                </div>

                <MagneticButton type="submit" disabled={submitting} variant="primary" style={{ width: '100%', padding: '12px' }}>
                  {submitting ? 'Joining Workspace...' : (
                    <>
                      {renderSafeIcon(CheckCircle2, { size: 16, style: { marginRight: '6px' } })}
                      Accept & Enter Workspace
                      {renderSafeIcon(ArrowRight, { size: 16, style: { marginLeft: '6px' } })}
                    </>
                  )}
                </MagneticButton>
              </form>
            </>
          )}
        </SpotlightCard>
      </div>
    </div>
  );
}
