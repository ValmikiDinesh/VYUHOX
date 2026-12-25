import React, { useEffect, useState } from 'react';
import { Brain, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react';
import { api } from '../../services/api';
import GuidedBusinessOnboarding from '../onboarding/GuidedBusinessOnboarding';

export default function BusinessProfilePanel({ activeWorkspace, onWorkspaceUpdated }) {
  const workspaceId = activeWorkspace?._id;
  const [brainSummary, setBrainSummary] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadSummary = async () => {
    if (!workspaceId) return;
    try {
      const res = await api.getBusinessProfile(workspaceId);
      if (res.success) {
        setBrainSummary(res.businessBrain || null);
      }
    } catch {
      // silent
    }
  };

  useEffect(() => {
    loadSummary();
  }, [workspaceId]);

  const handleManualSync = async () => {
    setSyncing(true);
    setMsg('');
    setErr('');
    try {
      const res = await api.syncBusinessProfileToBrain(workspaceId);
      if (res.success) {
        setBrainSummary(res.businessBrain || null);
        setMsg('Profile synchronized to your single Business Brain instance.');
      } else {
        setErr(res.message || 'Sync failed.');
      }
    } catch {
      setErr('Network error syncing Business Brain.');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', padding: '14px 16px', borderRadius: '12px', border: '1px solid var(--vy-border-accent)', background: 'var(--vy-accent-soft)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Brain size={20} style={{ color: 'var(--vy-accent-hi)' }} />
          <div>
            <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--vy-text-primary)' }}>
              {brainSummary ? 'Connected to Single Business Brain' : 'Business Brain Sync Ready'}
            </div>
            <div style={{ fontSize: '11px', color: 'var(--vy-text-secondary)' }}>
              {brainSummary
                ? `Model: ${brainSummary.operatingModelType || 'ONLINE'} • Offerings: ${brainSummary.identifiedServicesCount || 0} • Status: ${brainSummary.brainTrainingStatus || 'ACTIVE'}`
                : 'Saving your profile automatically seeds Developer 1’s BusinessBrain without creating duplicates.'}
            </div>
          </div>
        </div>
        <button
          type="button"
          disabled={syncing}
          onClick={handleManualSync}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--vy-border-accent)', background: 'var(--vy-bg-surface)', color: 'var(--vy-accent-hi)', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
        >
          <RefreshCw size={13} /> {syncing ? 'Syncing...' : 'Re-sync Brain'}
        </button>
      </div>

      {msg && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--vy-status-live)' }}>
          <CheckCircle2 size={14} /> {msg}
        </div>
      )}
      {err && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--vy-status-danger)' }}>
          <AlertCircle size={14} /> {err}
        </div>
      )}

      <GuidedBusinessOnboarding
        activeWorkspace={activeWorkspace}
        onComplete={(res) => {
          setBrainSummary(res.businessBrain || brainSummary);
          if (res.workspace && onWorkspaceUpdated) onWorkspaceUpdated(res.workspace);
        }}
      />
    </div>
  );
}
