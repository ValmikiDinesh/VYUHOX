import React, { useState } from 'react';
import { Lock, CheckCircle2, AlertCircle, ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { api } from '../../services/api';
import { SovereignShaderBackdrop } from '../../components/visuals/SovereignShaderBackdrop';
import { SpotlightCard } from '../../components/visuals/SpotlightCard';
import { MagneticButton } from '../../components/visuals/MagneticButton';
import VyuhaBrandMark from '../../components/ui/VyuhaBrandMark';
import { renderSafeIcon } from '../../components/ui/renderSafeIcon';

export default function ResetPassword({ onNavigateAuth, onBackToLanding }) {
  const [token] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('token') || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!token) {
      setError('Missing password reset token. Please use the link from your email.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      setError('Password must contain uppercase, lowercase, and at least one number.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.resetPassword(token, password);
      if (res.success) {
        setSuccess(res.message || 'Password updated successfully.');
      } else {
        setError(res.message || 'Invalid or expired reset link.');
      }
    } catch {
      setError('Unable to reset password right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', background: 'var(--vy-bg-canvas)', color: 'var(--vy-text-primary)' }}>
      <SovereignShaderBackdrop />
      <div style={{ position: 'relative', zIndex: 2, width: '100%', maxWidth: '440px' }}>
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
            {renderSafeIcon(Lock, { size: 20, style: { color: 'var(--vy-accent-primary)' } })}
            <h1 style={{ fontSize: '1.25rem', fontWeight: 700, margin: 0 }}>Set New Password</h1>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--vy-text-secondary)', marginBottom: '20px' }}>
            Choose a strong password to regain access. All previous sessions will be revoked.
          </p>

          {error && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '10px', background: 'rgba(229,72,77,0.12)', border: '1px solid rgba(229,72,77,0.35)', color: 'var(--vy-status-danger)', fontSize: '12px', marginBottom: '16px' }}>
              {renderSafeIcon(AlertCircle, { size: 16 })}
              <span>{error}</span>
            </div>
          )}

          {success ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px', borderRadius: '10px', background: 'var(--vy-accent-soft)', border: '1px solid var(--vy-border-accent)', color: 'var(--vy-status-live)', fontSize: '13px' }}>
                {renderSafeIcon(CheckCircle2, { size: 18 })}
                <span>{success}</span>
              </div>
              <MagneticButton variant="primary" onClick={() => onNavigateAuth?.('signin')} style={{ width: '100%', padding: '12px' }}>
                Proceed to Sign In {renderSafeIcon(ArrowRight, { size: 16, style: { marginLeft: '6px' } })}
              </MagneticButton>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--vy-text-secondary)', marginBottom: '6px' }}>
                  New Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 chars, upper, lower & number"
                  style={{ width: '100%', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--vy-text-secondary)', marginBottom: '6px' }}>
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  style={{ width: '100%', boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: 'var(--vy-text-secondary)' }}>
                {renderSafeIcon(ShieldCheck, { size: 14, style: { color: 'var(--vy-status-live)' } })}
                <span>Token is single-use and hashed with SHA-256.</span>
              </div>
              <MagneticButton type="submit" disabled={loading} variant="primary" style={{ width: '100%', padding: '12px', marginTop: '4px' }}>
                {loading ? 'Updating Password...' : 'Reset Password'}
              </MagneticButton>
            </form>
          )}
        </SpotlightCard>
      </div>
    </div>
  );
}
