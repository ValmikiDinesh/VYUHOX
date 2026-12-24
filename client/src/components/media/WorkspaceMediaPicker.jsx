import React, { useState, useEffect } from 'react';
import SlideOverDrawer from '../ui/SlideOverDrawer';
import Button from '../ui/Button';
import { renderSafeIcon } from '../ui/renderSafeIcon';
import { authStorage } from '../../services/authStorage';
import { resolveSafeMediaUrl } from '../../utils/safeMediaResolver';
import {
  getWorkspaceAssets,
  uploadWorkspaceAsset,
  generateVisualMedia,
} from '../../services/api';
import {
  Image as ImageIcon,
  Video,
  Music,
  Upload,
  Sparkles,
  Check,
  Search,
  Filter,
  RefreshCw,
  FolderOpen,
} from 'lucide-react';

/**
 * WorkspaceMediaPicker
 * Executive Media Asset Slide-Over Tray & Multi-Engine Generator.
 * 100% explicit styles, Option A Sovereign Gold styling, ZERO uncompiled Tailwind classes.
 */
export const WorkspaceMediaPicker = ({
  isOpen = false,
  onClose = () => {},
  onSelect = null,
  onSelectAsset = null,
  activeWorkspace = null,
  initialTab = 'library',
  title = 'Workspace Media Vault',
}) => {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [totalAssets, setTotalAssets] = useState(0);

  // AI Generator local state
  const [prompt, setPrompt] = useState('');
  const [taskType, setTaskType] = useState('imagePhotorealistic');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState(null);

  const workspaceId = activeWorkspace?._id || authStorage.getActiveWsId();

  const fetchAssets = async () => {
    if (!workspaceId) return;
    setLoading(true);
    try {
      const res = await getWorkspaceAssets({
        workspaceId,
        limit: 50,
        assetType: typeFilter !== 'ALL' ? typeFilter : undefined,
      });
      if (res?.success && Array.isArray(res.assets)) {
        setAssets(res.assets);
        setTotalAssets(res.total || res.assets.length);
      }
    } catch (err) {
      console.error('[WorkspaceMediaPicker] Asset fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchAssets();
    }
  }, [isOpen, workspaceId, typeFilter]);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !workspaceId) return;

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await uploadWorkspaceAsset(workspaceId, formData);
      if (res?.success && res.asset) {
        setAssets((prev) => [res.asset, ...prev]);
        setSelectedAsset(res.asset);
      }
    } catch (err) {
      console.error('[WorkspaceMediaPicker] File upload error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateAI = async () => {
    if (!prompt.trim() || !workspaceId) return;
    setGenerating(true);
    setGenError(null);

    try {
      const res = await generateVisualMedia({
        workspaceId,
        taskType,
        prompt: prompt.trim(),
        aspectRatio,
        targetPlatform: 'INSTAGRAM',
        userAuthorized: true,
      });

      if (res?.success && res.asset) {
        setAssets((prev) => [res.asset, ...prev]);
        setSelectedAsset(res.asset);
        setActiveTab('library');
      } else {
        setGenError(res?.message || 'Creative generation unavailable.');
      }
    } catch (err) {
      setGenError(err.message || 'Creative generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const filteredAssets = assets.filter((asset) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    const promptMatch = asset.generationPrompt?.toLowerCase().includes(q);
    const nameMatch = asset.originalName?.toLowerCase().includes(q) || asset.filename?.toLowerCase().includes(q);
    return promptMatch || nameMatch;
  });

  return (
    <SlideOverDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      subtitle={`Durable workspace media storage • ${totalAssets} total assets`}
      width="640px"
    >
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '16px' }}>
        {/* Navigation Tabs */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid var(--vy-border-subtle)', paddingBottom: '12px' }}>
          <button
            type="button"
            onClick={() => setActiveTab('library')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 12px',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 500,
              fontFamily: 'inherit',
              border: activeTab === 'library' ? '1px solid var(--vy-border-accent)' : '1px solid transparent',
              background: activeTab === 'library' ? 'var(--vy-accent-soft)' : 'transparent',
              color: activeTab === 'library' ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
              cursor: 'pointer',
              transition: 'all 160ms ease',
            }}
          >
            {renderSafeIcon(FolderOpen, { size: 16 })}
            Media Library ({assets.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('generate')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 12px',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 500,
              fontFamily: 'inherit',
              border: activeTab === 'generate' ? '1px solid var(--vy-border-accent)' : '1px solid transparent',
              background: activeTab === 'generate' ? 'var(--vy-accent-soft)' : 'transparent',
              color: activeTab === 'generate' ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
              cursor: 'pointer',
              transition: 'all 160ms ease',
            }}
          >
            {renderSafeIcon(Sparkles, { size: 16, color: 'var(--vy-accent-primary)' })}
            Generate with AI
          </button>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 12px',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 500,
              color: 'var(--vy-text-secondary)',
              cursor: 'pointer',
              marginLeft: 'auto',
              border: '1px solid var(--vy-border-subtle)',
              background: 'transparent',
            }}
          >
            {renderSafeIcon(Upload, { size: 14 })}
            Upload File
            <input type="file" style={{ display: 'none' }} onChange={handleFileUpload} accept="image/*,video/*,audio/*" />
          </label>
        </div>

        {/* TAB 1: MEDIA LIBRARY */}
        {activeTab === 'library' && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '12px', minHeight: 0 }}>
            {/* Filter Controls */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <Search style={{ width: '14px', height: '14px', position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--vy-text-secondary)' }} />
                <input
                  type="text"
                  placeholder="Search assets by prompt or name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ width: '100%', paddingLeft: '32px', boxSizing: 'border-box' }}
                />
              </div>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                style={{ padding: '8px 12px' }}
              >
                <option value="ALL">All Types</option>
                <option value="IMAGE">Images</option>
                <option value="VIDEO">Videos</option>
                <option value="AUDIO">Audio</option>
              </select>

              <button
                type="button"
                onClick={fetchAssets}
                title="Refresh"
                style={{
                  padding: '8px',
                  borderRadius: '10px',
                  border: '1px solid var(--vy-border-subtle)',
                  background: 'var(--vy-bg-input)',
                  color: 'var(--vy-text-secondary)',
                  cursor: 'pointer',
                }}
              >
                {renderSafeIcon(RefreshCw, { size: 14, style: { animation: loading ? 'spin 1s linear infinite' : 'none' } })}
              </button>
            </div>

            {/* Asset Grid */}
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                paddingRight: '4px',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))',
                gap: '12px',
              }}
            >
              {filteredAssets.map((asset) => {
                const isSelected = selectedAsset?._id === asset._id;
                const isVideo = asset.assetType === 'VIDEO' || asset.mimeType?.includes('video');
                const isAudio = asset.assetType === 'AUDIO' || asset.mimeType?.includes('audio');

                return (
                  <div
                    key={asset._id}
                    onClick={() => setSelectedAsset(asset)}
                    style={{
                      position: 'relative',
                      borderRadius: '12px',
                      border: isSelected ? '1px solid var(--vy-accent-gold)' : '1px solid var(--vy-border-subtle)',
                      padding: '8px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      background: isSelected ? 'var(--vy-accent-soft)' : 'var(--vy-bg-surface)',
                      boxShadow: isSelected ? '0 0 16px var(--vy-border-accent)' : 'none',
                      transition: 'all 160ms ease',
                    }}
                  >
                    {/* Media Preview Box */}
                    <div
                      style={{
                        width: '100%',
                        aspectRatio: '1/1',
                        borderRadius: '8px',
                        background: 'var(--vy-bg-glass)',
                        overflow: 'hidden',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        position: 'relative',
                      }}
                    >
                      {isVideo ? (
                        <div style={{ position: 'relative', width: '100%', height: '100%', background: '#05080F' }}>
                          <video
                            src={resolveSafeMediaUrl(asset.url || asset.originalUrl, activeWorkspace, { isReel: true })}
                            muted
                            playsInline
                            preload="metadata"
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                          <span
                            style={{
                              position: 'absolute',
                              top: '6px',
                              left: '6px',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontSize: '9px',
                              fontWeight: 700,
                              fontFamily: 'var(--font-mono, monospace)',
                              background: 'rgba(0,0,0,0.75)',
                              color: 'var(--vy-accent-hi)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            {renderSafeIcon(Video, { size: 10 })} VIDEO
                          </span>
                        </div>
                      ) : isAudio ? (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', color: 'var(--vy-text-secondary)' }}>
                          {renderSafeIcon(Music, { size: 32, color: '#22C58B' })}
                          <span style={{ fontSize: '10px', fontFamily: 'var(--font-mono, monospace)' }}>Audio Clip</span>
                        </div>
                      ) : (
                        <img
                          src={resolveSafeMediaUrl(asset.thumbnailUrl || asset.url || asset.originalUrl, activeWorkspace)}
                          alt={asset.generationPrompt || asset.filename}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          onError={(e) => {
                            e.target.style.display = 'none';
                          }}
                        />
                      )}

                      {/* Aspect Ratio Badge */}
                      {asset.aspectRatio && (
                        <span
                          style={{
                            position: 'absolute',
                            bottom: '4px',
                            right: '4px',
                            padding: '2px 4px',
                            borderRadius: '4px',
                            fontSize: '9px',
                            fontFamily: 'var(--font-mono, monospace)',
                            background: 'var(--vy-bg-glass)',
                            color: 'var(--vy-text-primary)',
                          }}
                        >
                          {asset.aspectRatio}
                        </span>
                      )}

                      {/* Selected Overlay */}
                      {isSelected && (
                        <div
                          style={{
                            position: 'absolute',
                            top: '4px',
                            right: '4px',
                            width: '20px',
                            height: '20px',
                            borderRadius: '50%',
                            background: 'var(--vy-accent-gold)',
                            color: 'var(--vy-on-accent)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {renderSafeIcon(Check, { size: 12, strokeWidth: 3 })}
                        </div>
                      )}
                    </div>

                    {/* Metadata */}
                    <div style={{ marginTop: '8px', textAlign: 'left' }}>
                      <p style={{ fontSize: '11px', fontWeight: 500, color: 'var(--vy-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', margin: 0 }}>
                        {asset.generationPrompt || asset.originalName || asset.filename}
                      </p>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '10px', fontFamily: 'var(--font-mono, monospace)', color: 'var(--vy-text-secondary)', marginTop: '4px' }}>
                        <span>{asset.providerUsed || 'storage'}</span>
                        <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {(asset.size || asset.fileSizeBytes) ? `${Math.round((asset.size || asset.fileSizeBytes) / 1024)} KB` : ''}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}

              {!loading && filteredAssets.length === 0 && (
                <div style={{ gridColumn: '1 / -1', padding: '48px 0', textAlign: 'center', color: 'var(--vy-text-secondary)' }}>
                  {renderSafeIcon(ImageIcon, { size: 32, style: { margin: '0 auto 8px auto', opacity: 0.4 } })}
                  <p style={{ fontSize: '12px', margin: 0 }}>No media assets found in this filter.</p>
                  <p style={{ fontSize: '11px', color: 'var(--vy-text-secondary)', marginTop: '4px' }}>Generate one with AI or upload a file.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: AI GENERATION */}
        {activeTab === 'generate' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '8px 0' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 500, color: 'var(--vy-text-primary)', marginBottom: '6px' }}>
                Visual Concept / Prompt
              </label>
              <textarea
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe the desired commercial creative (e.g., 'Modern executive holographic analytics dashboard in midnight obsidian and burnished gold tones')..."
                style={{ width: '100%', boxSizing: 'border-box' }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 500, color: 'var(--vy-text-primary)', marginBottom: '6px' }}>
                  Task Type
                </label>
                <select
                  value={taskType}
                  onChange={(e) => setTaskType(e.target.value)}
                  style={{ width: '100%', boxSizing: 'border-box' }}
                >
                  <option value="imagePhotorealistic">Photorealistic Studio Creative</option>
                  <option value="imageBrandVector">Brand Vector Graphic</option>
                  <option value="imageAdPoster">High-Converting Ad Poster</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 500, color: 'var(--vy-text-primary)', marginBottom: '6px' }}>
                  Aspect Ratio
                </label>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value)}
                  style={{ width: '100%', boxSizing: 'border-box' }}
                >
                  <option value="1:1">1:1 Square (Feed Post)</option>
                  <option value="4:5">4:5 Vertical (Instagram)</option>
                  <option value="9:16">9:16 Full Screen (Reels & Story)</option>
                  <option value="16:9">16:9 Landscape (Display & Web)</option>
                </select>
              </div>
            </div>

            {genError && (
              <div style={{ padding: '12px', borderRadius: '8px', background: 'rgba(229, 72, 77, 0.1)', border: '1px solid rgba(229, 72, 77, 0.25)', color: '#E5484D', fontSize: '12px' }}>
                ⚠️ {genError}
              </div>
            )}

            <Button
              variant="primary"
              size="md"
              onClick={handleGenerateAI}
              isLoading={generating}
              disabled={!prompt.trim() || generating}
              style={{ width: '100%', marginTop: '8px' }}
            >
              {renderSafeIcon(Sparkles, { size: 16, style: { marginRight: '8px' } })}
              Synthesize Creative with AI
            </Button>
          </div>
        )}

        {/* Footer Actions */}
        <div style={{ paddingTop: '12px', borderTop: '1px solid var(--vy-border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>

          <Button
            variant="primary"
            size="sm"
            disabled={!selectedAsset}
            onClick={() => {
              if (selectedAsset) {
                if (typeof onSelect === 'function') onSelect(selectedAsset);
                if (typeof onSelectAsset === 'function') onSelectAsset(selectedAsset);
                onClose();
              }
            }}
          >
            {renderSafeIcon(Check, { size: 16, style: { marginRight: '4px' } })}
            Select Asset
          </Button>
        </div>
      </div>
    </SlideOverDrawer>
  );
};

export default WorkspaceMediaPicker;
