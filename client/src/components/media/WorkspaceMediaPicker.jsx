import React, { useState, useEffect } from 'react';
import SlideOverDrawer from '../ui/SlideOverDrawer';
import Button from '../ui/Button';
import StatusPill from '../ui/StatusPill';
import { renderSafeIcon } from '../ui/renderSafeIcon';
import { api, getWorkspaceAssets, generateVisualImage } from '../../services/api';
import { authStorage } from '../../services/authStorage';
import {
  Image as ImageIcon,
  Video,
  Music,
  Upload,
  Sparkles,
  Search,
  Filter,
  Check,
  RefreshCw,
  FolderOpen,
} from 'lucide-react';

/**
 * WorkspaceMediaPicker
 * Reusable slide-over drawer to browse, upload, or AI-generate durable WorkspaceAssets.
 */
export const WorkspaceMediaPicker = ({
  isOpen = false,
  onClose = () => {},
  onSelect = () => {},
  defaultType = 'ALL',
  defaultModule = '',
  title = 'Workspace Media Library',
}) => {
  const [activeTab, setActiveTab] = useState('library'); // 'library' | 'generate' | 'upload'
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [totalAssets, setTotalAssets] = useState(0);
  const [selectedAsset, setSelectedAsset] = useState(null);

  // Filters
  const [typeFilter, setTypeFilter] = useState(defaultType);
  const [moduleFilter, setModuleFilter] = useState(defaultModule);
  const [searchQuery, setSearchQuery] = useState('');

  // AI Generation State
  const [prompt, setPrompt] = useState('');
  const [taskType, setTaskType] = useState('imagePhotorealistic');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');

  const workspaceId = authStorage.getActiveWsId();

  const fetchAssets = async () => {
    if (!workspaceId) return;
    setLoading(true);
    try {
      const params = { workspaceId, page: 1, limit: 30 };
      if (typeFilter !== 'ALL') params.assetType = typeFilter;
      if (moduleFilter) params.linkedModule = moduleFilter;

      const res = await getWorkspaceAssets(params);
      if (res && res.success && Array.isArray(res.assets)) {
        setAssets(res.assets);
        setTotalAssets(res.total || res.pagination?.total || res.assets.length);
      }
    } catch (err) {
      console.warn('[WorkspaceMediaPicker] Failed to fetch assets:', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchAssets();
      setSelectedAsset(null);
      setGenError('');
    }
  }, [isOpen, typeFilter, moduleFilter]);

  const handleGenerateAI = async () => {
    if (!prompt.trim() || !workspaceId) return;
    setGenerating(true);
    setGenError('');
    try {
      const res = await generateVisualImage({
        workspaceId,
        prompt: prompt.trim(),
        taskType,
        aspectRatio,
        linkedModule: moduleFilter || 'general',
      });

      if (res?.success && res.asset) {
        setAssets((prev) => [res.asset, ...prev]);
        setSelectedAsset(res.asset);
        setActiveTab('library');
      } else {
        setGenError(res?.error || res?.message || 'Media provider quota limit reached.');
      }
    } catch (err) {
      setGenError(err.message || 'Generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !workspaceId) return;

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('workspaceId', workspaceId);

      const token = authStorage.getToken();
      const res = await fetch('/api/assets/upload', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-workspace-id': workspaceId,
        },
        body: formData,
      });

      const data = await res.json();
      if (data?.success && data.asset) {
        setAssets((prev) => [data.asset, ...prev]);
        setSelectedAsset(data.asset);
        setActiveTab('library');
      }
    } catch (err) {
      console.warn('[WorkspaceMediaPicker] Upload error:', err.message);
    } finally {
      setLoading(false);
    }
  };

  const filteredAssets = assets.filter((item) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      (item.originalName || '').toLowerCase().includes(q) ||
      (item.generationPrompt || '').toLowerCase().includes(q) ||
      (item.assetType || '').toLowerCase().includes(q)
    );
  });

  return (
    <SlideOverDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      subtitle={`Durable workspace media storage • ${totalAssets} total assets`}
      width="640px"
    >
      <div className="flex flex-col h-full space-y-4">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3">
          <button
            onClick={() => setActiveTab('library')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'library'
                ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {renderSafeIcon(FolderOpen, { className: 'w-4 h-4' })}
            Media Library ({assets.length})
          </button>

          <button
            onClick={() => setActiveTab('generate')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'generate'
                ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {renderSafeIcon(Sparkles, { className: 'w-4 h-4 text-cyan-400' })}
            Generate with AI
          </button>

          <label className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200 cursor-pointer ml-auto border border-white/[0.08] hover:border-white/20">
            {renderSafeIcon(Upload, { className: 'w-3.5 h-3.5' })}
            Upload File
            <input type="file" className="hidden" onChange={handleFileUpload} accept="image/*,video/*,audio/*" />
          </label>
        </div>

        {/* TAB 1: MEDIA LIBRARY */}
        {activeTab === 'library' && (
          <div className="flex-1 flex flex-col space-y-3 min-h-0">
            {/* Filter Controls */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search assets by prompt or name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 bg-[#0B101B] border border-white/[0.08] rounded-lg text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-2.5 py-1.5 bg-[#0B101B] border border-white/[0.08] rounded-lg text-xs text-slate-300 focus:outline-none"
              >
                <option value="ALL">All Types</option>
                <option value="IMAGE">Images</option>
                <option value="VIDEO">Videos</option>
                <option value="AUDIO">Audio</option>
              </select>

              <button
                onClick={fetchAssets}
                title="Refresh"
                className="p-1.5 bg-[#0B101B] border border-white/[0.08] rounded-lg text-slate-400 hover:text-slate-200"
              >
                {renderSafeIcon(RefreshCw, { className: `w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}` })}
              </button>
            </div>

            {/* Asset Grid */}
            <div className="flex-1 overflow-y-auto pr-1 grid grid-cols-2 sm:grid-cols-3 gap-3">
              {filteredAssets.map((asset) => {
                const isSelected = selectedAsset?._id === asset._id;
                const isVideo = asset.assetType === 'VIDEO' || asset.mimeType?.includes('video');
                const isAudio = asset.assetType === 'AUDIO' || asset.mimeType?.includes('audio');

                return (
                  <div
                    key={asset._id}
                    onClick={() => setSelectedAsset(asset)}
                    className={`relative group rounded-xl border p-2 flex flex-col justify-between cursor-pointer transition-all ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-950/40 shadow-[0_0_15px_rgba(99,102,241,0.3)]'
                        : 'border-white/[0.08] bg-[#0B101B] hover:border-white/20'
                    }`}
                  >
                    {/* Media Preview Box */}
                    <div className="w-full aspect-square rounded-lg bg-black/40 overflow-hidden flex items-center justify-center relative">
                      {isVideo ? (
                        <div className="flex flex-col items-center gap-1 text-slate-400">
                          {renderSafeIcon(Video, { className: 'w-8 h-8 text-cyan-400' })}
                          <span className="text-[10px] font-mono">Reel / Video</span>
                        </div>
                      ) : isAudio ? (
                        <div className="flex flex-col items-center gap-1 text-slate-400">
                          {renderSafeIcon(Music, { className: 'w-8 h-8 text-emerald-400' })}
                          <span className="text-[10px] font-mono">Audio Clip</span>
                        </div>
                      ) : (
                        <img
                          src={asset.thumbnailUrl || asset.url || asset.originalUrl}
                          alt={asset.generationPrompt || asset.filename}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                          onError={(e) => {
                            e.target.style.display = 'none';
                          }}
                        />
                      )}

                      {/* Aspect Ratio Badge */}
                      {asset.aspectRatio && (
                        <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded text-[9px] font-mono bg-black/70 text-slate-300">
                          {asset.aspectRatio}
                        </span>
                      )}

                      {/* Selected Overlay */}
                      {isSelected && (
                        <div className="absolute top-1 right-1 w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center">
                          {renderSafeIcon(Check, { className: 'w-3 h-3 stroke-[3]' })}
                        </div>
                      )}
                    </div>

                    {/* Metadata */}
                    <div className="mt-2 text-left">
                      <p className="text-[11px] font-medium text-slate-200 truncate">
                        {asset.generationPrompt || asset.originalName || asset.filename}
                      </p>
                      <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mt-1">
                        <span>{asset.providerUsed || 'storage'}</span>
                        <span className="tabular-nums">
                          {asset.fileSizeBytes ? `${Math.round(asset.fileSizeBytes / 1024)} KB` : ''}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}

              {!loading && filteredAssets.length === 0 && (
                <div className="col-span-full py-12 text-center text-slate-400">
                  {renderSafeIcon(ImageIcon, { className: 'w-8 h-8 mx-auto mb-2 opacity-40' })}
                  <p className="text-xs">No media assets found in this filter.</p>
                  <p className="text-[11px] text-slate-400 mt-1">Generate one with AI or upload a file.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: AI GENERATION */}
        {activeTab === 'generate' && (
          <div className="space-y-4 py-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Visual Concept / Prompt
              </label>
              <textarea
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe the desired commercial creative (e.g., 'Modern executive holographic analytics dashboard in midnight obsidian and electric violet tones')..."
                className="w-full px-3 py-2 bg-[#0B101B] border border-white/[0.08] rounded-xl text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Task Type</label>
                <select
                  value={taskType}
                  onChange={(e) => setTaskType(e.target.value)}
                  className="w-full px-2.5 py-2 bg-[#0B101B] border border-white/[0.08] rounded-xl text-xs text-slate-200 focus:outline-none"
                >
                  <option value="imagePhotorealistic">Photorealistic Studio Creative</option>
                  <option value="imageBrandVector">Brand Vector Graphic</option>
                  <option value="imageAdPoster">High-Converting Ad Poster</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Aspect Ratio</label>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value)}
                  className="w-full px-2.5 py-2 bg-[#0B101B] border border-white/[0.08] rounded-xl text-xs text-slate-200 focus:outline-none"
                >
                  <option value="1:1">1:1 Square (Feed Post)</option>
                  <option value="4:5">4:5 Vertical (Instagram)</option>
                  <option value="9:16">9:16 Full Screen (Reels & Story)</option>
                  <option value="16:9">16:9 Landscape (Display & Web)</option>
                </select>
              </div>
            </div>

            {genError && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs">
                ⚠️ {genError}
              </div>
            )}

            <Button
              variant="primary"
              size="md"
              onClick={handleGenerateAI}
              isLoading={generating}
              disabled={!prompt.trim() || generating}
              className="w-full mt-2"
            >
              {renderSafeIcon(Sparkles, { className: 'w-4 h-4 mr-2' })}
              Synthesize Creative with AI
            </Button>
          </div>
        )}

        {/* Footer Actions */}
        <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>

          <Button
            variant="primary"
            size="sm"
            disabled={!selectedAsset}
            onClick={() => {
              if (selectedAsset) {
                onSelect(selectedAsset);
                onClose();
              }
            }}
          >
            {renderSafeIcon(Check, { className: 'w-4 h-4 mr-1' })}
            Select Asset
          </Button>
        </div>
      </div>
    </SlideOverDrawer>
  );
};

export default WorkspaceMediaPicker;
