import React, { useState } from 'react';
import {
  Users,
  Search,
  Plus,
  Download,
  Upload,
  Phone,
  Mail,
  MessageSquare,
  Send,
  Trash2,
  ExternalLink,
  ChevronDown,
  Filter,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { api } from '../services/api';
import { authStorage } from '../services/authStorage';
import { notifyToast } from '../utils/safeFormat';
import CrmLifecyclePanel from '../components/crm/CrmLifecyclePanel';
import SalesPipelinePanel from '../components/crm/SalesPipelinePanel';

export default function LeadsView({
  leads = [],
  activeWorkspace,
  onOpenNewLeadModal,
  onOpenBulkImportModal,
  onUpdateLeadStage,
  onDeleteLead,
}) {
  const [activeStageFilter, setActiveStageFilter] = useState('ALL');
  const [activeSourceFilter, setActiveSourceFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const stages = [
    { id: 'ALL', label: 'All Leads' },
    { id: 'Prospect', label: 'Prospects' },
    { id: 'Contacted', label: 'Contacted' },
    { id: 'Qualified', label: 'Qualified' },
    { id: 'Demo_Booked', label: 'Demo Booked' },
    { id: 'Won', label: 'Won' },
    { id: 'Lost', label: 'Lost' },
  ];

  const sources = ['ALL', 'Scraper', 'Form', 'Ad', 'Inbound'];

  const filteredLeads = leads.filter((lead) => {
    const matchesStage = activeStageFilter === 'ALL' || lead.stage === activeStageFilter;
    const matchesSource = activeSourceFilter === 'ALL' || lead.source === activeSourceFilter;
    const matchesSearch =
      searchTerm === '' ||
      lead.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      lead.company?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      lead.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      lead.title?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesStage && matchesSource && matchesSearch;
  });

  const [isExporting, setIsExporting] = useState(false);

  const handleExportCSV = async () => {
    const wsId = activeWorkspace?._id || authStorage.getActiveWsId();
    if (!wsId) return;
    setIsExporting(true);
    try {
      await api.exportLeadsCsv(wsId, {
        stage: activeStageFilter !== 'ALL' ? activeStageFilter : undefined,
        source: activeSourceFilter !== 'ALL' ? activeSourceFilter : undefined,
        search: searchTerm || undefined,
      });
    } catch (err) {
      console.error('Failed to export leads CSV:', err);
      notifyToast(err.message || 'Failed to export leads CSV', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div style={{ padding: '28px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <CrmLifecyclePanel activeWorkspace={activeWorkspace} />
      <SalesPipelinePanel activeWorkspace={activeWorkspace} />
      {/* Top Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.5rem', fontWeight: '800' }}>
              Lead Finder & Pipeline CRM
            </h2>
            <span className="badge badge-gold">{filteredLeads.length} Leads</span>
          </div>
          <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
            Waterfall-enriched prospects with omnichannel routing and automated qualification
          </p>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            onClick={handleExportCSV}
            disabled={isExporting}
            className="btn-secondary"
            style={{ padding: '8px 14px', opacity: isExporting ? 0.7 : 1, cursor: isExporting ? 'wait' : 'pointer' }}
          >
            {isExporting ? <RefreshCw size={15} className="animate-spin" /> : <Download size={15} />}
            {isExporting ? 'Exporting...' : 'Export CSV'}
          </button>
          <button onClick={onOpenBulkImportModal} className="btn-secondary" style={{ padding: '8px 14px' }}>
            <Upload size={15} /> Bulk Import
          </button>
          <button onClick={onOpenNewLeadModal} className="btn-primary" style={{ padding: '8px 16px' }}>
            <Plus size={16} /> Add Lead
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="glass-panel" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* Stage Filter Tabs */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflowX: 'auto', paddingBottom: '4px' }}>
          {stages.map((stage) => {
            const count = stage.id === 'ALL' ? leads.length : leads.filter((l) => l.stage === stage.id).length;
            const isSelected = activeStageFilter === stage.id;
            return (
              <button
                key={stage.id}
                onClick={() => setActiveStageFilter(stage.id)}
                style={{
                  padding: '6px 14px',
                  borderRadius: '8px',
                  border: isSelected ? '1px solid var(--vy-border-accent)' : '1px solid transparent',
                  background: isSelected ? 'var(--vy-accent-soft)' : 'var(--vy-bg-subtle)',
                  color: isSelected ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
                  fontSize: '0.8125rem',
                  fontWeight: isSelected ? '600' : '500',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.15s ease',
                }}
              >
                <span>{stage.label}</span>
                <span style={{
                  fontSize: '0.7rem',
                  padding: '1px 6px',
                  borderRadius: '999px',
                  background: isSelected ? 'var(--vy-border-accent)' : 'var(--vy-border-subtle)',
                }}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search & Source filter row */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '14px', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: '260px' }}>
            <Search size={16} color='var(--vy-text-tertiary)' style={{ position: 'absolute', left: '12px', top: '12px' }} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter by name, company, job title, email..."
              className="input-glass"
              style={{ paddingLeft: '36px' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', fontWeight: '600' }}>SOURCE:</span>
            {sources.map((src) => (
              <button
                key={src}
                onClick={() => setActiveSourceFilter(src)}
                style={{
                  padding: '5px 10px',
                  borderRadius: '6px',
                  fontSize: '0.75rem',
                  cursor: 'pointer',
                  border: 'none',
                  background: activeSourceFilter === src ? 'var(--vy-border-subtle)' : 'transparent',
                  color: activeSourceFilter === src ? 'var(--vy-text-primary)' : 'var(--vy-text-secondary)',
                  fontWeight: activeSourceFilter === src ? '600' : '400',
                }}
              >
                {src}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Leads Table */}
      <div className="glass-panel" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.8125rem' }}>
            <thead>
              <tr style={{
                background: 'var(--vy-bg-subtle)',
                borderBottom: '1px solid var(--vy-border-subtle)',
                color: 'var(--text-dim)',
                textTransform: 'uppercase',
                fontSize: '0.7rem',
                letterSpacing: '0.05em',
              }}>
                <th style={{ padding: '14px 20px' }}>Contact & Title</th>
                <th style={{ padding: '14px 16px' }}>Company</th>
                <th style={{ padding: '14px 16px' }}>Channels</th>
                <th style={{ padding: '14px 16px' }}>AI Score</th>
                <th style={{ padding: '14px 16px' }}>Source</th>
                <th style={{ padding: '14px 16px' }}>Stage Selector</th>
                <th style={{ padding: '14px 20px', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-dim)' }}>
                    No leads found matching your criteria. Click "+ Add Lead" or use "Bulk Import".
                  </td>
                </tr>
              ) : (
                filteredLeads.map((lead) => (
                  <tr
                    key={lead._id}
                    style={{
                      borderBottom: '1px solid var(--vy-bg-subtle)',
                      transition: 'background 0.15s ease',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--vy-bg-subtle)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    {/* Contact Info */}
                    <td style={{ padding: '14px 20px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{
                          width: '34px',
                          height: '34px',
                          borderRadius: '8px',
                          background: 'linear-gradient(135deg, var(--vy-accent-soft), rgba(16, 185, 129, 0.2))',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: 'var(--vy-accent-hi)',
                          fontWeight: '700',
                        }}>
                          {lead.name.substring(0, 1)}
                        </div>
                        <div>
                          <div style={{ fontWeight: '600', color: 'var(--vy-text-primary)' }}>{lead.name}</div>
                          <div style={{ fontSize: '0.725rem', color: 'var(--text-dim)' }}>{lead.title || 'Executive'}</div>
                        </div>
                      </div>
                    </td>

                    {/* Company */}
                    <td style={{ padding: '14px 16px', color: 'var(--vy-text-primary)', fontWeight: '500' }}>
                      {lead.company || 'Direct'}
                    </td>

                    {/* Channels */}
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {lead.email && (
                          <a
                            href={`mailto:${lead.email}`}
                            title={`Email: ${lead.email}`}
                            style={{ color: 'var(--vy-accent-hi)', display: 'flex', alignItems: 'center' }}
                          >
                            <Mail size={15} />
                          </a>
                        )}
                        {lead.phone && (
                          <a
                            href={`tel:${lead.phone}`}
                            title={`Phone: ${lead.phone}`}
                            style={{ color: '#34D399', display: 'flex', alignItems: 'center' }}
                          >
                            <Phone size={15} />
                          </a>
                        )}
                        {lead.channels?.whatsapp && (
                          <span title={`WhatsApp: ${lead.channels.whatsapp}`} style={{ color: '#10B981', display: 'flex', alignItems: 'center' }}>
                            <MessageSquare size={15} />
                          </span>
                        )}
                        {lead.channels?.telegram && (
                          <span title={`Telegram: ${lead.channels.telegram}`} style={{ color: 'var(--vy-accent-hi)', display: 'flex', alignItems: 'center' }}>
                            <Send size={15} />
                          </span>
                        )}
                      </div>
                    </td>

                    {/* AI Score */}
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{
                          width: '45px',
                          height: '6px',
                          borderRadius: '999px',
                          background: 'var(--vy-border-subtle)',
                          overflow: 'hidden',
                        }}>
                          <div style={{
                            width: `${lead.score}%`,
                            height: '100%',
                            background: lead.score >= 80 ? '#10B981' : lead.score >= 60 ? 'var(--vy-accent-primary)' : '#F59E0B',
                          }} />
                        </div>
                        <span style={{
                          fontSize: '0.75rem',
                          fontWeight: '700',
                          color: lead.score >= 80 ? '#34D399' : 'var(--vy-text-primary)',
                        }}>
                          {lead.score}
                        </span>
                      </div>
                    </td>

                    {/* Source */}
                    <td style={{ padding: '14px 16px' }}>
                      <span className="badge badge-gray">{lead.source}</span>
                    </td>

                    {/* Stage Selector */}
                    <td style={{ padding: '14px 16px' }}>
                      <select
                        value={lead.stage}
                        onChange={(e) => onUpdateLeadStage(lead._id, e.target.value)}
                        style={{
                          background: 'var(--vy-bg-glass)',
                          border: '1px solid var(--vy-border-subtle)',
                          color: 'var(--vy-text-primary)',
                          borderRadius: '6px',
                          padding: '4px 8px',
                          fontSize: '0.75rem',
                          outline: 'none',
                          cursor: 'pointer',
                        }}
                      >
                        <option value="Prospect">Prospect</option>
                        <option value="Contacted">Contacted</option>
                        <option value="Qualified">Qualified</option>
                        <option value="Demo_Booked">Demo Booked</option>
                        <option value="Won">Won</option>
                        <option value="Lost">Lost</option>
                      </select>
                    </td>

                    {/* Actions */}
                    <td style={{ padding: '14px 20px', textAlign: 'right' }}>
                      <button
                        onClick={() => onDeleteLead(lead._id)}
                        className="btn-icon"
                        style={{ width: '28px', height: '28px' }}
                        title="Delete Lead"
                      >
                        <Trash2 size={13} color="#F43F5E" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
