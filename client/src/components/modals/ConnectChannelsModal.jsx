import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle,
  AlertCircle,
  ShieldCheck,
  Radio,
  Plug,
  RefreshCw,
} from 'lucide-react';
import {
  WhatsAppLogo,
  GoogleLogo,
  MetaLogo,
} from '../SocialLogos';
import { api } from '../../services/api';

const CHANNEL_METADATA = [
  {
    serviceName: 'whatsapp_cloud',
    label: 'WhatsApp Business Cloud API',
    logo: WhatsAppLogo,
    color: '#22C58B',
    inputType: 'whatsapp',
    description: 'Two-way WhatsApp messaging, template dispatches, and verified webhook delivery.',
  },
  {
    serviceName: 'google_workspace',
    label: 'Google Workspace / Gmail OAuth',
    logo: GoogleLogo,
    color: 'var(--vy-accent-primary)',
    inputType: 'email',
    description: 'Corporate Gmail OAuth sender & reply tracking for outbound email cadences.',
  },
  {
    serviceName: 'meta_ads',
    label: 'Meta Marketing & Instagram Lead Gen',
    logo: MetaLogo,
    color: 'var(--vy-accent-hi)',
    inputType: 'apiKey',
    description: 'Meta Graph API campaign publishing, Lead Ads webhook, and attribution sync.',
  },
  {
    serviceName: 'google_ads',
    label: 'Google Ads & Search Conversions',
    logo: GoogleLogo,
    color: 'var(--vy-accent-hi)',
    inputType: 'apiKey',
    description: 'Search, Performance Max, and offline conversion synchronization.',
  },
];

const hasVerifiedChannelProof = (record) => {
  if (!record || record.isActive === false) return false;
  if (record.verificationStatus !== 'CONNECTED') return false;
  const oauth = record.oauthDetails || {};
  const creds = record.credentials || {};
  return Boolean(
    record.isManuallyVerified ||
      oauth.accountEmail ||
      oauth.phoneNumberId ||
      oauth.callerIdPhone ||
      oauth.accessToken ||
      creds.apiKey
  );
};

export default function ConnectChannelsModal({ isOpen, onClose, activeWorkspace }) {
  const [activeService, setActiveService] = useState('whatsapp_cloud');
  const [recordsByService, setRecordsByService] = useState({});
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusBanner, setStatusBanner] = useState(null);

  const [inputs, setInputs] = useState({
    whatsappPhoneId: '',
    whatsappToken: '',
    accountEmail: '',
    apiKey: '',
  });

  const loadChannels = async () => {
    if (!activeWorkspace?._id) return;
    setLoading(true);
    try {
      const res = await api.getWorkspaceIntegrations(activeWorkspace._id);
      if (res?.success && Array.isArray(res.integrations)) {
        const nextMap = {};
        for (const item of res.integrations) {
          nextMap[item.serviceName] = item;
        }
        setRecordsByService(nextMap);
      } else {
        setRecordsByService({});
      }
    } catch {
      setRecordsByService({});
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setStatusBanner(null);
      loadChannels();
    }
  }, [isOpen, activeWorkspace?._id]);

  if (!isOpen) return null;

  const selectedMeta = CHANNEL_METADATA.find((c) => c.serviceName === activeService) || CHANNEL_METADATA[0];
  const currentRecord = recordsByService[selectedMeta.serviceName] || null;
  const isSelectedConnected = hasVerifiedChannelProof(currentRecord);

  const handleConnect = async () => {
    if (!activeWorkspace?._id) return;
    setSubmitting(true);
    setStatusBanner(null);
    try {
      const payload = {
        workspaceId: activeWorkspace._id,
        serviceName: selectedMeta.serviceName,
      };

      if (selectedMeta.inputType === 'email') {
        if (!inputs.accountEmail.trim()) {
          setStatusBanner({ type: 'error', message: 'Enter your corporate email address before connecting.' });
          setSubmitting(false);
          return;
        }
        payload.accountEmail = inputs.accountEmail.trim();
      } else if (selectedMeta.inputType === 'whatsapp') {
        if (!inputs.whatsappPhoneId.trim() || !inputs.whatsappToken.trim()) {
          setStatusBanner({ type: 'error', message: 'Enter both Meta Phone Number ID and System Access Token.' });
          setSubmitting(false);
          return;
        }
        payload.customCredentials = {
          phoneNumberId: inputs.whatsappPhoneId.trim(),
          apiKey: inputs.whatsappToken.trim(),
        };
      } else {
        if (!inputs.apiKey.trim()) {
          setStatusBanner({ type: 'error', message: 'Enter a valid access token or API credential.' });
          setSubmitting(false);
          return;
        }
        payload.customCredentials = { apiKey: inputs.apiKey.trim() };
      }

      const res = await api.connectChannelOAuth(payload);
      if (res?.success) {
        setStatusBanner({ type: 'success', message: res.message || `${selectedMeta.label} connected.` });
        setInputs({ whatsappPhoneId: '', whatsappToken: '', accountEmail: '', apiKey: '' });
        await loadChannels();
      } else {
        setStatusBanner({ type: 'error', message: res?.message || 'Failed to save integration credentials.' });
      }
    } catch (err) {
      setStatusBanner({ type: 'error', message: err?.message || 'Connection failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePing = async () => {
    if (!activeWorkspace?._id) return;
    setSubmitting(true);
    setStatusBanner(null);
    try {
      const res = await api.pingChannelIntegration(activeWorkspace._id, selectedMeta.serviceName);
      if (res?.success) {
        setStatusBanner({
          type: 'success',
          message: res.message || `${selectedMeta.label} health check passed (${res.latencyMs ?? '--'}ms).`,
        });
        await loadChannels();
      } else {
        setStatusBanner({ type: 'error', message: res?.message || 'Channel health check failed.' });
      }
    } catch (err) {
      setStatusBanner({ type: 'error', message: err?.message || 'Unable to verify channel connection.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDisconnect = async () => {
    if (!activeWorkspace?._id) return;
    setSubmitting(true);
    setStatusBanner(null);
    try {
      const res = await api.disconnectChannelIntegration(activeWorkspace._id, selectedMeta.serviceName);
      if (res?.success) {
        setStatusBanner({ type: 'info', message: res.message || `${selectedMeta.label} disconnected.` });
        await loadChannels();
      } else {
        setStatusBanner({ type: 'error', message: res?.message || 'Failed to disconnect channel.' });
      }
    } catch (err) {
      setStatusBanner({ type: 'error', message: err?.message || 'Failed to disconnect channel.' });
    } finally {
      setSubmitting(false);
    }
  };

  const LogoComp = selectedMeta.logo;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'var(--vy-bg-glass)',
        backdropFilter: 'blur(12px)',
        zIndex: 100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
    >
      <div
        className="card"
        style={{
          maxWidth: '860px',
          width: '100%',
          maxHeight: '90vh',
          overflow: 'hidden',
          padding: 0,
          background: 'var(--vy-bg-surface)',
          border: '1px solid var(--vy-border-subtle, var(--vy-border-subtle))',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.7)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid var(--vy-border-subtle, var(--vy-border-subtle))',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: '800', margin: 0, color: 'var(--vy-text-primary)' }}>
              Connect Channels &amp; Integrations
            </h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--vy-text-secondary)', margin: '4px 0 0' }}>
              Link verified messaging and advertising credentials scoped strictly to {activeWorkspace?.name || 'your workspace'}.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: 'var(--vy-text-secondary)', cursor: 'pointer', padding: '6px' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Status Feedback Banner */}
        {statusBanner && (
          <div
            style={{
              background:
                statusBanner.type === 'error'
                  ? 'rgba(229, 72, 77, 0.15)'
                  : statusBanner.type === 'success'
                  ? 'rgba(34, 197, 139, 0.15)'
                  : 'var(--vy-accent-soft)',
              borderBottom: '1px solid var(--vy-border-subtle)',
              padding: '10px 24px',
              fontSize: '0.84rem',
              color:
                statusBanner.type === 'error'
                  ? 'var(--vy-status-danger)'
                  : statusBanner.type === 'success'
                  ? 'var(--vy-status-live)'
                  : 'var(--vy-accent-gold-hi)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            {statusBanner.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle size={16} />}
            <span>{statusBanner.message}</span>
          </div>
        )}

        {/* Body */}
        <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', flex: 1, minHeight: '420px', overflow: 'hidden' }}>
          {/* Left Channel List */}
          <div
            style={{
              background: 'var(--vy-bg-subtle)',
              borderRight: '1px solid var(--vy-border-subtle, var(--vy-border-subtle))',
              padding: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              overflowY: 'auto',
            }}
          >
            {CHANNEL_METADATA.map((ch) => {
              const Logo = ch.logo;
              const isSelected = activeService === ch.serviceName;
              const isConn = hasVerifiedChannelProof(recordsByService[ch.serviceName]);
              return (
                <button
                  key={ch.serviceName}
                  type="button"
                  onClick={() => {
                    setActiveService(ch.serviceName);
                    setStatusBanner(null);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: isSelected ? 'var(--vy-accent-soft)' : 'transparent',
                    border: isSelected ? '1px solid var(--vy-border-accent)' : '1px solid transparent',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Logo size={22} />
                    <div>
                      <div style={{ fontSize: '0.82rem', fontWeight: '700', color: 'var(--vy-text-primary)' }}>
                        {ch.label}
                      </div>
                      <div style={{ fontSize: '0.7rem', color: isConn ? 'var(--vy-status-live)' : 'var(--vy-text-secondary)' }}>
                        {loading ? 'Checking...' : isConn ? 'Connected' : 'Not Connected'}
                      </div>
                    </div>
                  </div>
                  <span
                    style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      background: isConn ? 'var(--vy-status-live)' : 'var(--vy-text-tertiary)',
                    }}
                  />
                </button>
              );
            })}
          </div>

          {/* Right Configuration Panel */}
          <div style={{ padding: '24px', overflowY: 'auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <LogoComp size={30} />
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                    {selectedMeta.label}
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>
                    {selectedMeta.description}
                  </p>
                </div>
              </div>
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: '700',
                  padding: '4px 10px',
                  borderRadius: '6px',
                  background: isSelectedConnected ? 'rgba(34, 197, 139, 0.12)' : 'var(--vy-border-subtle)',
                  color: isSelectedConnected ? 'var(--vy-status-live)' : 'var(--vy-text-secondary)',
                  border: '1px solid var(--vy-border-subtle)',
                }}
              >
                {isSelectedConnected ? 'Connected' : 'Not Connected'}
              </span>
            </div>

            {isSelectedConnected ? (
              <div
                style={{
                  padding: '14px',
                  borderRadius: '10px',
                  background: 'rgba(34, 197, 139, 0.08)',
                  border: '1px solid rgba(34, 197, 139, 0.25)',
                  marginBottom: '20px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Radio size={18} color="#22C58B" />
                  <div>
                    <div style={{ fontSize: '0.84rem', fontWeight: '700', color: '#22C58B' }}>
                      {currentRecord?.oauthDetails?.accountEmail ||
                        currentRecord?.oauthDetails?.callerIdPhone ||
                        currentRecord?.oauthDetails?.phoneNumberId ||
                        'Credentials Saved in Encrypted Vault'}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)' }}>
                      Workspace-isolated integration active
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  disabled={submitting}
                  className="btn btn-secondary"
                  style={{ padding: '6px 12px', fontSize: '0.75rem' }}
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <div
                style={{
                  padding: '14px',
                  borderRadius: '10px',
                  background: 'var(--vy-bg-subtle)',
                  border: '1px solid var(--vy-border-subtle)',
                  marginBottom: '20px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  color: 'var(--vy-text-secondary)',
                  fontSize: '0.8rem',
                }}
              >
                <Plug size={16} />
                <span>Not Connected. Enter verified credentials below to link this channel to your workspace.</span>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '20px' }}>
              {selectedMeta.inputType === 'whatsapp' && (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '600', marginBottom: '4px' }}>
                      Meta Phone Number ID
                    </label>
                    <input
                      type="text"
                      value={inputs.whatsappPhoneId}
                      onChange={(e) => setInputs({ ...inputs, whatsappPhoneId: e.target.value })}
                      placeholder="Enter Meta Phone Number ID"
                      className="input"
                      style={{ width: '100%', padding: '10px 12px' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '600', marginBottom: '4px' }}>
                      System User Access Token
                    </label>
                    <input
                      type="password"
                      value={inputs.whatsappToken}
                      onChange={(e) => setInputs({ ...inputs, whatsappToken: e.target.value })}
                      placeholder="Paste permanent token"
                      className="input"
                      style={{ width: '100%', padding: '10px 12px', fontFamily: 'monospace' }}
                    />
                  </div>
                </>
              )}

              {selectedMeta.inputType === 'email' && (
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '600', marginBottom: '4px' }}>
                    Corporate Sender Email
                  </label>
                  <input
                    type="email"
                    value={inputs.accountEmail}
                    onChange={(e) => setInputs({ ...inputs, accountEmail: e.target.value })}
                    placeholder="founder@yourcompany.com"
                    className="input"
                    style={{ width: '100%', padding: '10px 12px' }}
                  />
                </div>
              )}

              {selectedMeta.inputType === 'apiKey' && (
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '600', marginBottom: '4px' }}>
                    Access Token / API Credential
                  </label>
                  <input
                    type="password"
                    value={inputs.apiKey}
                    onChange={(e) => setInputs({ ...inputs, apiKey: e.target.value })}
                    placeholder="Paste encrypted integration credential"
                    className="input"
                    style={{ width: '100%', padding: '10px 12px', fontFamily: 'monospace' }}
                  />
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                onClick={handleConnect}
                disabled={submitting}
                className="btn btn-primary"
                style={{ flex: 1, padding: '10px', fontWeight: '700', fontSize: '0.85rem' }}
              >
                {submitting ? 'Saving...' : 'Save & Connect Channel'}
              </button>
              {isSelectedConnected && (
                <button
                  type="button"
                  onClick={handlePing}
                  disabled={submitting}
                  className="btn btn-secondary"
                  style={{ padding: '10px 16px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <RefreshCw size={14} />
                  <span>Ping</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '16px 24px',
            borderTop: '1px solid var(--vy-border-subtle, var(--vy-border-subtle))',
            background: 'var(--vy-bg-canvas)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ShieldCheck size={14} color="#22C58B" />
            <span>AES-256-GCM Encrypted Vaults • Strict 1:1 Tenant Isolation</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-secondary"
            style={{ padding: '8px 18px', fontSize: '0.85rem' }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
