import React, { useState, useEffect } from 'react';
import {
  Lock,
  Key,
  CheckCircle,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Mail,
  Shield,
  Eye,
  EyeOff,
  Check,
  X,
  RefreshCw,
} from 'lucide-react';
import { api } from '../../services/api';

export default function SetupPassword({ onNavigateAuth, onBackToLanding }) {
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  // Resend Link State
  const [showResend, setShowResend] = useState(false);
  const [resendEmail, setResendEmail] = useState('');
  const [resendLoading, setResendLoading] = useState(false);
  const [resendMessage, setResendMessage] = useState(null);
  const [resendError, setResendError] = useState(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlToken = params.get('token');
      if (urlToken) {
        setToken(urlToken.trim());
      } else {
        setShowResend(true);
      }
    } catch (e) {
      setShowResend(true);
    }
  }, []);

  // Cooldown timer for rate limiting
  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const interval = setInterval(() => {
      setCooldownSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [cooldownSeconds]);

  // Password criteria checks
  const criteria = {
    length: password.length >= 8,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    match: password.length > 0 && password === confirmPassword,
  };

  const isPasswordValid =
    criteria.length &&
    criteria.uppercase &&
    criteria.lowercase &&
    criteria.number &&
    criteria.match;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!token) {
      setError('Activation token is missing. Please request a new setup link below.');
      setShowResend(true);
      return;
    }

    if (!criteria.length) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (!criteria.uppercase) {
      setError('Password must contain at least one uppercase letter (A-Z).');
      return;
    }
    if (!criteria.lowercase) {
      setError('Password must contain at least one lowercase letter (a-z).');
      return;
    }
    if (!criteria.number) {
      setError('Password must contain at least one numeric digit (0-9).');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.setupPassword({ token, password });
      if (res && res.success) {
        setSuccess(true);
      } else {
        const errMsg = res?.message || 'Failed to set password.';
        setError(errMsg);
        if (
          errMsg.toLowerCase().includes('expired') ||
          errMsg.toLowerCase().includes('invalid') ||
          errMsg.toLowerCase().includes('already been used')
        ) {
          setShowResend(true);
        }
      }
    } catch (err) {
      setError(err?.message || 'Network error occurred while setting password.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async (e) => {
    e.preventDefault();
    setResendError(null);
    setResendMessage(null);

    if (!resendEmail || !resendEmail.trim()) {
      setResendError('Please enter your account email address.');
      return;
    }

    if (cooldownSeconds > 0) {
      setResendError(`Please wait ${cooldownSeconds}s before requesting another link.`);
      return;
    }

    setResendLoading(true);
    try {
      const res = await api.resendSetupLink({ email: resendEmail.trim() });
      if (res && res.success) {
        setResendMessage(res.message || 'If an eligible unactivated account exists, a setup link has been sent.');
        setCooldownSeconds(60);
      } else if (res && res.retryAfter) {
        setCooldownSeconds(res.retryAfter);
        setResendError(res.message || 'Too many requests. Please wait.');
      } else {
        setResendError(res?.message || 'Unable to process request.');
      }
    } catch (err) {
      setResendError(err?.message || 'Network error while requesting setup link.');
    } finally {
      setResendLoading(false);
    }
  };

  const navigateToLogin = () => {
    if (onNavigateAuth) {
      onNavigateAuth('signin');
    } else if (typeof window !== 'undefined' && window.history?.pushState) {
      window.history.pushState(null, '', '/login');
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#090D16',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px 16px',
      fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      color: 'var(--vy-text-primary)',
    }}>
      <div style={{
        width: '100%',
        maxWidth: '480px',
        background: 'linear-gradient(180deg, #131B2E 0%, #0F172A 100%)',
        border: '1px solid var(--vy-accent-soft)',
        borderRadius: '16px',
        padding: '36px 32px',
        boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
      }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '28px' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '56px',
            height: '56px',
            borderRadius: '14px',
            background: 'linear-gradient(135deg, var(--vy-accent-soft) 0%, var(--vy-accent-soft) 100%)',
            border: '1px solid var(--vy-border-accent)',
            marginBottom: '16px',
          }}>
            <Shield style={{ width: '28px', height: '28px', color: 'var(--vy-accent-hi)' }} />
          </div>
          <h1 style={{
            fontSize: '1.625rem',
            fontWeight: '700',
            letterSpacing: '-0.025em',
            margin: '0 0 8px 0',
            color: 'var(--vy-text-primary)',
          }}>
            {success ? 'Account Activated!' : 'Set Your Account Password'}
          </h1>
          <p style={{
            fontSize: '0.875rem',
            color: 'var(--vy-text-secondary)',
            margin: 0,
            lineHeight: 1.5,
          }}>
            {success
              ? 'Your password has been successfully configured. You can now log in to access your VYUHOX workspace.'
              : 'Complete your account setup by creating a secure password for your workspace.'}
          </p>
        </div>

        {/* Success View */}
        {success ? (
          <div>
            <div style={{
              background: 'rgba(34, 197, 94, 0.1)',
              border: '1px solid rgba(34, 197, 94, 0.3)',
              borderRadius: '10px',
              padding: '16px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              marginBottom: '24px',
            }}>
              <CheckCircle style={{ width: '24px', height: '24px', color: '#4ADE80', flexShrink: 0 }} />
              <div style={{ fontSize: '0.875rem', color: '#DCFCE7' }}>
                Your password has been securely saved and your setup token deactivated.
              </div>
            </div>

            <button
              onClick={navigateToLogin}
              style={{
                width: '100%',
                padding: '12px 20px',
                borderRadius: '8px',
                border: 'none',
                background: 'var(--vy-cta-gradient)',
                color: 'var(--vy-bg-surface)',
                fontWeight: '700',
                fontSize: '0.925rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: '0 4px 14px var(--vy-border-accent)',
              }}
            >
              <span>Proceed to Login</span>
              <ArrowRight style={{ width: '18px', height: '18px' }} />
            </button>
          </div>
        ) : (
          /* Password Setup Form */
          <>
            {error && (
              <div style={{
                background: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                borderRadius: '8px',
                padding: '12px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                marginBottom: '20px',
                fontSize: '0.84rem',
                color: '#FCA5A5',
              }}>
                <AlertCircle style={{ width: '18px', height: '18px', flexShrink: 0, color: '#F87171' }} />
                <span>{error}</span>
              </div>
            )}

            {token ? (
              <form onSubmit={handleSubmit}>
                {/* New Password */}
                <div style={{ marginBottom: '18px' }}>
                  <label style={{
                    display: 'block',
                    fontSize: '0.8125rem',
                    fontWeight: '600',
                    color: 'var(--vy-text-secondary)',
                    marginBottom: '6px',
                  }}>
                    New Password
                  </label>
                  <div style={{ position: 'relative' }}>
                    <div style={{
                      position: 'absolute',
                      left: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--vy-text-tertiary)',
                      display: 'flex',
                      alignItems: 'center',
                    }}>
                      <Lock style={{ width: '16px', height: '16px' }} />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters..."
                      required
                      style={{
                        width: '100%',
                        padding: '10px 40px 10px 36px',
                        background: 'var(--vy-bg-surface)',
                        border: '1px solid rgba(148, 163, 184, 0.2)',
                        borderRadius: '8px',
                        color: 'var(--vy-text-primary)',
                        fontSize: '0.875rem',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      style={{
                        position: 'absolute',
                        right: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--vy-text-tertiary)',
                        cursor: 'pointer',
                        padding: '2px',
                      }}
                    >
                      {showPassword ? (
                        <EyeOff style={{ width: '16px', height: '16px' }} />
                      ) : (
                        <Eye style={{ width: '16px', height: '16px' }} />
                      )}
                    </button>
                  </div>
                </div>

                {/* Confirm Password */}
                <div style={{ marginBottom: '20px' }}>
                  <label style={{
                    display: 'block',
                    fontSize: '0.8125rem',
                    fontWeight: '600',
                    color: 'var(--vy-text-secondary)',
                    marginBottom: '6px',
                  }}>
                    Confirm Password
                  </label>
                  <div style={{ position: 'relative' }}>
                    <div style={{
                      position: 'absolute',
                      left: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--vy-text-tertiary)',
                      display: 'flex',
                      alignItems: 'center',
                    }}>
                      <Key style={{ width: '16px', height: '16px' }} />
                    </div>
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password..."
                      required
                      style={{
                        width: '100%',
                        padding: '10px 40px 10px 36px',
                        background: 'var(--vy-bg-surface)',
                        border: '1px solid rgba(148, 163, 184, 0.2)',
                        borderRadius: '8px',
                        color: 'var(--vy-text-primary)',
                        fontSize: '0.875rem',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      style={{
                        position: 'absolute',
                        right: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--vy-text-tertiary)',
                        cursor: 'pointer',
                        padding: '2px',
                      }}
                    >
                      {showConfirmPassword ? (
                        <EyeOff style={{ width: '16px', height: '16px' }} />
                      ) : (
                        <Eye style={{ width: '16px', height: '16px' }} />
                      )}
                    </button>
                  </div>
                </div>

                {/* Password Criteria Checklist */}
                <div style={{
                  background: 'var(--vy-bg-glass)',
                  border: '1px solid rgba(148, 163, 184, 0.1)',
                  borderRadius: '8px',
                  padding: '12px 14px',
                  marginBottom: '22px',
                }}>
                  <div style={{
                    fontSize: '0.75rem',
                    fontWeight: '700',
                    color: 'var(--vy-text-secondary)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    marginBottom: '8px',
                  }}>
                    Security Requirements
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', fontSize: '0.78rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: criteria.length ? '#4ADE80' : 'var(--vy-text-tertiary)' }}>
                      {criteria.length ? <Check style={{ width: '14px', height: '14px' }} /> : <X style={{ width: '14px', height: '14px' }} />}
                      <span>8+ characters</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: criteria.uppercase ? '#4ADE80' : 'var(--vy-text-tertiary)' }}>
                      {criteria.uppercase ? <Check style={{ width: '14px', height: '14px' }} /> : <X style={{ width: '14px', height: '14px' }} />}
                      <span>Uppercase (A-Z)</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: criteria.lowercase ? '#4ADE80' : 'var(--vy-text-tertiary)' }}>
                      {criteria.lowercase ? <Check style={{ width: '14px', height: '14px' }} /> : <X style={{ width: '14px', height: '14px' }} />}
                      <span>Lowercase (a-z)</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: criteria.number ? '#4ADE80' : 'var(--vy-text-tertiary)' }}>
                      {criteria.number ? <Check style={{ width: '14px', height: '14px' }} /> : <X style={{ width: '14px', height: '14px' }} />}
                      <span>Number (0-9)</span>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || !isPasswordValid}
                  style={{
                    width: '100%',
                    padding: '12px 20px',
                    borderRadius: '8px',
                    border: 'none',
                    background: isPasswordValid
                      ? 'var(--vy-cta-gradient)'
                      : 'rgba(51, 65, 85, 0.5)',
                    color: isPasswordValid ? 'var(--vy-bg-surface)' : 'var(--vy-text-tertiary)',
                    fontWeight: '700',
                    fontSize: '0.925rem',
                    cursor: isPasswordValid && !loading ? 'pointer' : 'not-allowed',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    transition: 'all 0.15s ease',
                    boxShadow: isPasswordValid ? '0 4px 14px var(--vy-border-accent)' : 'none',
                  }}
                >
                  {loading ? (
                    <>
                      <RefreshCw style={{ width: '16px', height: '16px', animation: 'spin 1s linear infinite' }} />
                      <span>Saving Password...</span>
                    </>
                  ) : (
                    <>
                      <span>Complete Account Setup</span>
                      <ArrowRight style={{ width: '16px', height: '16px' }} />
                    </>
                  )}
                </button>
              </form>
            ) : null}

            {/* Request / Resend Setup Link Section */}
            {(showResend || !token) && (
              <div style={{
                marginTop: token ? '28px' : '0',
                paddingTop: token ? '24px' : '0',
                borderTop: token ? '1px solid rgba(148, 163, 184, 0.15)' : 'none',
              }}>
                <h2 style={{
                  fontSize: '0.95rem',
                  fontWeight: '600',
                  color: 'var(--vy-text-primary)',
                  marginBottom: '6px',
                }}>
                  Need a new setup link?
                </h2>
                <p style={{
                  fontSize: '0.8125rem',
                  color: 'var(--vy-text-secondary)',
                  marginBottom: '16px',
                  lineHeight: 1.4,
                }}>
                  If your activation token has expired or is invalid, enter your registered email address below to receive a new activation link.
                </p>

                {resendMessage && (
                  <div style={{
                    background: 'rgba(34, 197, 94, 0.12)',
                    border: '1px solid rgba(34, 197, 94, 0.3)',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    fontSize: '0.8125rem',
                    color: '#86EFAC',
                    marginBottom: '14px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}>
                    <CheckCircle style={{ width: '16px', height: '16px', flexShrink: 0 }} />
                    <span>{resendMessage}</span>
                  </div>
                )}

                {resendError && (
                  <div style={{
                    background: 'rgba(239, 68, 68, 0.12)',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    fontSize: '0.8125rem',
                    color: '#FCA5A5',
                    marginBottom: '14px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}>
                    <AlertCircle style={{ width: '16px', height: '16px', flexShrink: 0 }} />
                    <span>{resendError}</span>
                  </div>
                )}

                <form onSubmit={handleResend} style={{ display: 'flex', gap: '8px', flexDirection: 'column' }}>
                  <div style={{ position: 'relative' }}>
                    <div style={{
                      position: 'absolute',
                      left: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--vy-text-tertiary)',
                      display: 'flex',
                      alignItems: 'center',
                    }}>
                      <Mail style={{ width: '16px', height: '16px' }} />
                    </div>
                    <input
                      type="email"
                      value={resendEmail}
                      onChange={(e) => setResendEmail(e.target.value)}
                      placeholder="Registered billing email..."
                      required
                      style={{
                        width: '100%',
                        padding: '10px 12px 10px 36px',
                        background: 'var(--vy-bg-surface)',
                        border: '1px solid rgba(148, 163, 184, 0.2)',
                        borderRadius: '8px',
                        color: 'var(--vy-text-primary)',
                        fontSize: '0.875rem',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={resendLoading || cooldownSeconds > 0}
                    style={{
                      padding: '10px 16px',
                      borderRadius: '8px',
                      border: '1px solid var(--vy-border-accent)',
                      background: cooldownSeconds > 0 ? 'rgba(51, 65, 85, 0.3)' : 'var(--vy-accent-soft)',
                      color: cooldownSeconds > 0 ? 'var(--vy-text-tertiary)' : 'var(--vy-accent-hi)',
                      fontWeight: '600',
                      fontSize: '0.85rem',
                      cursor: cooldownSeconds > 0 || resendLoading ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                    }}
                  >
                    {resendLoading ? (
                      <>
                        <RefreshCw style={{ width: '14px', height: '14px', animation: 'spin 1s linear infinite' }} />
                        <span>Sending...</span>
                      </>
                    ) : cooldownSeconds > 0 ? (
                      <span>Resend available in {cooldownSeconds}s</span>
                    ) : (
                      <>
                        <Mail style={{ width: '14px', height: '14px' }} />
                        <span>Send New Setup Link</span>
                      </>
                    )}
                  </button>
                </form>
              </div>
            )}
          </>
        )}

        {/* Back Link */}
        <div style={{
          marginTop: '24px',
          textAlign: 'center',
          fontSize: '0.8125rem',
          color: 'var(--vy-text-tertiary)',
        }}>
          <button
            onClick={navigateToLogin}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--vy-accent-hi)',
              cursor: 'pointer',
              fontWeight: '600',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <ArrowLeft style={{ width: '14px', height: '14px' }} />
            <span>Return to Sign In</span>
          </button>
        </div>
      </div>
    </div>
  );
}
