import { authStorage } from './authStorage.js';
import { API_PREFIX, resolveApiUrl } from './runtimeConfig.js';

const API_BASE = API_PREFIX;

const EXPLICIT_AUTH_ERROR_CODES = new Set(['TOKEN_EXPIRED', 'TOKEN_INVALID', 'AUTH_REQUIRED']);

export const resolveRequestPortal = (url = '') => {
  if (typeof url === 'string') {
    if (url.includes('/api/admin') || url.includes('/auth/admin-login')) {
      return 'admin';
    }
  }
  return authStorage.getPortalFromPath();
};

export const getAuthHeaders = (extra = {}, portal = null) => {
  const activePortal = authStorage.resolvePortal(portal);
  const token = authStorage.getToken(activePortal);
  const wsId = authStorage.getActiveWsId(activePortal);
  const headers = { ...extra };
  if (token && !headers['Authorization'] && !headers['authorization']) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (wsId && !headers['x-workspace-id']) {
    headers['x-workspace-id'] = String(wsId);
  }
  return headers;
};

export const authedFetch = async (url, options = {}) => {
  const { portal: explicitPortal, ...fetchOptions } = options || {};
  const portal = explicitPortal ? authStorage.resolvePortal(explicitPortal) : resolveRequestPortal(url);
  const token = authStorage.getToken(portal);
  const wsId = authStorage.getActiveWsId(portal);
  const headers = { ...(fetchOptions.headers || {}) };
  if (token && !headers['Authorization'] && !headers['authorization']) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (wsId && !headers['x-workspace-id']) {
    headers['x-workspace-id'] = String(wsId);
  }
  const hadAuthHeader = Boolean(headers['Authorization'] || headers['authorization']);
  const targetUrl = resolveApiUrl(url);
  const res = await fetch(targetUrl, { ...fetchOptions, headers });

  // Global 401 Session Expiry Interceptor — ONLY clear portal session on explicit VYUHOX auth errors when a token was sent
  if (res.status === 401 && hadAuthHeader) {
    const isAuthRoute =
      typeof url === 'string' &&
      (url.includes('/auth/login') ||
        url.includes('/auth/admin-login') ||
        url.includes('/auth/register') ||
        url.includes('/auth/bootstrap') ||
        url.includes('/auth/setup-password'));
    if (!isAuthRoute && typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      const cloned = await res.clone().json().catch(() => null);
      const errCode = cloned?.code || '';
      if (EXPLICIT_AUTH_ERROR_CODES.has(errCode)) {
        const now = Date.now();
        const throttleKey = `_last401Dispatch_${portal}`;
        if (!window[throttleKey] || now - window[throttleKey] > 2000) {
          window[throttleKey] = now;
          window.dispatchEvent(
            new CustomEvent('vyuhox:session_expired', {
              detail: {
                status: 401,
                portal,
                code: errCode,
                url,
                message: cloned?.message || 'Your session has expired. Please sign in again.',
              },
            })
          );
        }
      }
    }
  }

  return res;
};

export const safeFetchJson = async (url, options = {}) => {
  try {
    const res = await authedFetch(url, options);
    const text = await res.text();
    if (!text || !text.trim()) {
      if (!res.ok) {
        return {
          success: false,
          httpStatus: res.status,
          message: `Server returned HTTP ${res.status} with empty response.`,
        };
      }
      return { success: true, httpStatus: res.status };
    }
    try {
      const data = JSON.parse(text);
      if (!res.ok && data.success === undefined) {
        data.success = false;
      }
      if (data && typeof data === 'object' && data.httpStatus === undefined) {
        data.httpStatus = res.status;
      }
      return data;
    } catch {
      if (!res.ok) {
        return {
          success: false,
          httpStatus: res.status,
          message: `Server error (${res.status}): ${text.slice(0, 150)}`,
        };
      }
      return {
        success: false,
        httpStatus: res.status,
        message: `Unexpected response format: ${text.slice(0, 100)}`,
      };
    }
  } catch (networkErr) {
    return {
      success: false,
      httpStatus: 0,
      isNetworkError: true,
      message: networkErr.message?.includes('abort')
        ? 'Request timed out. The server is continuing in background.'
        : `Network connection error: ${networkErr.message}`,
    };
  }
};

export const api = {
  // Generic portal-aware JSON helpers returning axios-compatible { data, status, ...data }
  request: async (method, url, body = undefined, options = {}) => {
    const fetchOpts = {
      method,
      ...options,
      headers: {
        ...(body !== undefined && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
      ...(body !== undefined ? { body: body instanceof FormData ? body : JSON.stringify(body) } : {}),
    };
    const data = await safeFetchJson(url, fetchOpts);
    return {
      ...(data && typeof data === 'object' ? data : {}),
      data,
      status: data?.httpStatus || (data?.success ? 200 : 500),
    };
  },
  get: (url, options = {}) => api.request('GET', url, undefined, options),
  post: (url, body, options = {}) => api.request('POST', url, body, options),
  put: (url, body, options = {}) => api.request('PUT', url, body, options),
  patch: (url, body, options = {}) => api.request('PATCH', url, body, options),
  delete: (url, options = {}) => api.request('DELETE', url, undefined, options),

  // Auth
  login: async (credentials) => {
    const res = await authedFetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    });
    return res.json();
  },
  register: async (data) => {
    const res = await authedFetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  adminLogin: async (credentials) => {
    const res = await authedFetch(`${API_BASE}/auth/admin-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    });
    return res.json();
  },
  setupPassword: async ({ token, password }) => {
    const res = await authedFetch(`${API_BASE}/auth/setup-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, password }),
    });
    return res.json();
  },
  resendSetupLink: async ({ email }) => {
    const res = await authedFetch(`${API_BASE}/auth/resend-setup-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    return res.json();
  },
  updateProfile: async (payload) => {
    return safeFetchJson(`${API_BASE}/auth/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },
  changePassword: async ({ currentPassword, newPassword }) => {
    return safeFetchJson(`${API_BASE}/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  // Workspaces
  getWorkspaces: async (workspaceId) => {
    const headers = getAuthHeaders();
    if (workspaceId) headers['x-workspace-id'] = workspaceId;
    const res = await authedFetch(`${API_BASE}/workspaces`, { headers });
    return res.json();
  },
  getWorkspaceStats: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/workspaces/${workspaceId}/stats`, {
      headers: getAuthHeaders({ 'x-workspace-id': workspaceId }),
    });
    return res.json();
  },
  createWorkspace: async (data) => {
    const res = await authedFetch(`${API_BASE}/workspaces`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(data),
    });
    return res.json();
  },
  updateWorkspace: async (id, data) => {
    const res = await authedFetch(`${API_BASE}/workspaces/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', 'x-workspace-id': id }),
      body: JSON.stringify(data),
    });
    return res.json();
  },
  setOperatingMode: async (id, mode) => {
    const res = await authedFetch(`${API_BASE}/workspaces/${id}/operating-mode`, {
      method: 'PATCH',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', 'x-workspace-id': id }),
      body: JSON.stringify({ operatingMode: mode }),
    });
    return res.json();
  },
  superadminManageWorkspace: async (id, data) => {
    const res = await authedFetch(`${API_BASE}/workspaces/${id}/superadmin-manage`, {
      method: 'PATCH',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', 'x-workspace-id': id }),
      body: JSON.stringify(data),
    });
    return res.json();
  },
  getWorkspacePulse: async (workspaceId) => {
    if (!workspaceId) return { success: false, stages: [] };
    return safeFetchJson(`${API_BASE}/workspaces/${workspaceId}/pulse`, {
      headers: getAuthHeaders({ 'x-workspace-id': workspaceId }),
    });
  },
  searchWorkspace: async (workspaceId, query = '') => {
    if (!workspaceId || !String(query || '').trim()) return { success: true, results: [] };
    return safeFetchJson(
      `${API_BASE}/workspaces/${workspaceId}/search?q=${encodeURIComponent(String(query).trim())}`,
      { headers: getAuthHeaders({ 'x-workspace-id': workspaceId }) }
    );
  },
  updateWorkspacePreferences: async (workspaceId, prefs = {}) => {
    if (!workspaceId) return { success: false };
    return safeFetchJson(`${API_BASE}/workspaces/${workspaceId}/preferences`, {
      method: 'PUT',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', 'x-workspace-id': workspaceId }),
      body: JSON.stringify(prefs),
    });
  },

  // Leads
  getLeads: async (workspaceId, params = {}) => {
    const query = new URLSearchParams(params).toString();
    const res = await authedFetch(`${API_BASE}/leads?${query}`, {
      headers: getAuthHeaders({ 'x-workspace-id': workspaceId }),
    });
    return res.json();
  },
  createLead: async (workspaceId, leadData) => {
    const res = await authedFetch(`${API_BASE}/leads`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', 'x-workspace-id': workspaceId }),
      body: JSON.stringify(leadData),
    });
    return res.json();
  },
  updateLeadStage: async (workspaceId, leadId, stage) => {
    const res = await authedFetch(`${API_BASE}/leads/${leadId}/stage`, {
      method: 'PATCH',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', 'x-workspace-id': workspaceId }),
      body: JSON.stringify({ stage }),
    });
    return res.json();
  },
  deleteLead: async (workspaceId, leadId) => {
    const res = await authedFetch(`${API_BASE}/leads/${leadId}`, {
      method: 'DELETE',
      headers: getAuthHeaders({ 'x-workspace-id': workspaceId }),
    });
    return res.json();
  },
  exportLeadsCsv: async (workspaceId, filters = {}) => {
    const params = new URLSearchParams();
    if (workspaceId) params.append('workspaceId', workspaceId);
    if (filters.stage && filters.stage !== 'ALL') params.append('stage', filters.stage);
    if (filters.source && filters.source !== 'ALL') params.append('source', filters.source);
    if (filters.verificationStatus && filters.verificationStatus !== 'ALL') {
      params.append('verificationStatus', filters.verificationStatus);
    }
    if (filters.status && filters.status !== 'ALL') params.append('status', filters.status);
    if (filters.search) params.append('search', filters.search);

    const queryString = params.toString() ? `?${params.toString()}` : '';
    const res = await authedFetch(`${API_BASE}/leads/export${queryString}`, {
      method: 'GET',
      headers: getAuthHeaders({ 'x-workspace-id': workspaceId }),
    });

    if (!res.ok) {
      let errorMsg = `CSV export failed (HTTP ${res.status})`;
      try {
        const errorJson = await res.json();
        if (errorJson && errorJson.message) errorMsg = errorJson.message;
      } catch (_) {
        const errorText = await res.text();
        if (errorText) errorMsg = errorText.slice(0, 150);
      }
      throw new Error(errorMsg);
    }

    const blob = await res.blob();

    let filename = `vyuhox-leads-${workspaceId || 'export'}.csv`;
    const disposition = res.headers.get('Content-Disposition') || res.headers.get('content-disposition');
    if (disposition && disposition.includes('filename=')) {
      const match = disposition.match(/filename="?([^";]+)"?/i);
      if (match && match[1]) {
        filename = match[1].trim();
      }
    }

    if (typeof window !== 'undefined') {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      }, 100);
    }

    return { success: true, filename };
  },
  bulkImportLeads: async (workspaceId, leads) => {
    const res = await authedFetch(`${API_BASE}/leads/bulk-import`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', 'x-workspace-id': workspaceId }),
      body: JSON.stringify({ leads }),
    });
    return res.json();
  },
  executeBulkAction: async (workspaceId, leadIds, action, targetStage) => {
    const res = await authedFetch(`${API_BASE}/leads/bulk-action`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', 'x-workspace-id': workspaceId }),
      body: JSON.stringify({ leadIds, action, targetStage }),
    });
    return res.json();
  },

  // Real-time Lead Scraper
  startScraper: async (workspaceId, params) => {
    const res = await authedFetch(`${API_BASE}/scraper/start`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', 'x-workspace-id': workspaceId }),
      body: JSON.stringify({ ...params, workspaceId }),
    });
    return res.json();
  },
  getScraperStatus: async (workspaceIdOrJobId, maybeJobId) => {
    const jobId = maybeJobId || workspaceIdOrJobId;
    const wsId = maybeJobId ? workspaceIdOrJobId : authStorage.getActiveWsId();
    const headers = wsId ? getAuthHeaders({ 'x-workspace-id': wsId }) : getAuthHeaders();
    const res = await authedFetch(`${API_BASE}/scraper/status/${jobId}`, { headers });
    return res.json();
  },

  // Wallet
  getExchangeRate: async () => {
    try {
      const res = await authedFetch(`${API_BASE}/wallet/exchange-rate`);
      if (!res.ok) return { success: false, exchangeRate: null };
      return await res.json();
    } catch {
      return { success: false, exchangeRate: null };
    }
  },
  getWallet: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/wallet`, {
      headers: getAuthHeaders(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
    });
    return res.json();
  },
  addFunds: async (workspaceId, amountUSD, paymentMethod) => {
    const res = await authedFetch(`${API_BASE}/wallet/add-funds`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}) }),
      body: JSON.stringify({ amountUSD, paymentMethod }),
    });
    return res.json();
  },
  createRechargeOrder: async (workspaceId, amountUSD, currency = 'USD', paymentMethod = 'STRIPE') => {
    const res = await authedFetch(`${API_BASE}/wallet/create-recharge-order`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}) }),
      body: JSON.stringify({ amountUSD, currency, paymentMethod }),
    });
    return res.json();
  },
  getWalletLedger: async (workspaceId, params = {}) => {
    const query = new URLSearchParams(params).toString();
    const res = await authedFetch(`${API_BASE}/wallet/ledger${query ? `?${query}` : ''}`, {
      headers: getAuthHeaders(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
    });
    return res.json();
  },
  reconcileWallet: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/wallet/reconcile`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}) }),
    });
    return res.json();
  },
  updateWalletSettings: async (workspaceId, settings) => {
    const res = await authedFetch(`${API_BASE}/wallet/settings`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}) }),
      body: JSON.stringify(settings),
    });
    return res.json();
  },

  // Auth / Me
  getMe: async (token = null, portal = null) => {
    const activePortal = authStorage.resolvePortal(portal);
    const resolvedToken = token || authStorage.getToken(activePortal);
    const headers = getAuthHeaders(
      resolvedToken ? { Authorization: `Bearer ${resolvedToken}` } : {},
      activePortal
    );
    return safeFetchJson(`${API_BASE}/auth/me`, { headers, portal: activePortal });
  },

  // Strategy (Phase 2)
  scanWebsite: async (workspaceId, urlOrPayload) => {
    const payload = typeof urlOrPayload === 'string'
      ? { url: urlOrPayload, workspaceId }
      : { ...urlOrPayload, workspaceId };
    return safeFetchJson(`${API_BASE}/strategy/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-workspace-id': workspaceId },
      body: JSON.stringify(payload),
    });
  },
  scanWebsitePublic: async (url) => {
    return safeFetchJson(`${API_BASE}/strategy/scan-public`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
  },
  getStrategy: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/strategy/${workspaceId}`, {
      headers: { 'x-workspace-id': workspaceId },
    });
    return res.json();
  },
  recrawlWebsite: async (workspaceId) => {
    return safeFetchJson(`${API_BASE}/strategy/recrawl`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId }),
    });
  },
  toggleChannel: async (strategyId, channelName, enabled) => {
    const res = await authedFetch(`${API_BASE}/strategy/${strategyId}/channels`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channelName, enabled }),
    });
    return res.json();
  },
  getBrainStatus: async (workspaceId) => {
    return safeFetchJson(`${API_BASE}/strategy/brain-status?workspaceId=${workspaceId}`, {
      headers: { 'x-workspace-id': workspaceId },
    });
  },
  trainBrain: async (workspaceId, payload) => {
    return safeFetchJson(`${API_BASE}/strategy/train-brain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-workspace-id': workspaceId },
      body: JSON.stringify({ ...payload, workspaceId }),
    });
  },
  getMasterBrainStatus: async () => {
    return safeFetchJson(`${API_BASE}/strategy/master-brain/status`);
  },
  updateServices: async (workspaceId, payload) => {
    return safeFetchJson(`${API_BASE}/strategy/update-services`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-workspace-id': workspaceId },
      body: JSON.stringify({ ...payload, workspaceId }),
    });
  },
  updateStrategy: async (strategyId, payload) => {
    return safeFetchJson(`${API_BASE}/strategy/${strategyId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  // Scraper & Waterfall Enrichment (Phase 3)
  approveAndSendLead: async (workspaceId, leadId, data = {}) => {
    const res = await authedFetch(`${API_BASE}/leads/${leadId}/approve-and-send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-workspace-id': workspaceId },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  approveAndSendAllLeads: async (workspaceId, data = {}) => {
    const res = await authedFetch(`${API_BASE}/leads/approve-and-send-all`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-workspace-id': workspaceId },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  generateLeadDraft: async (workspaceId, leadId, customGoal = '') => {
    const res = await authedFetch(`${API_BASE}/leads/${leadId}/generate-draft`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-workspace-id': workspaceId },
      body: JSON.stringify({ customGoal }),
    });
    return res.json();
  },
  generateDraftsAll: async (workspaceId, leadIds = []) => {
    const res = await authedFetch(`${API_BASE}/leads/generate-drafts-all`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-workspace-id': workspaceId },
      body: JSON.stringify({ leadIds }),
    });
    return res.json();
  },
  startChatWithLead: async (workspaceId, leadId, data = {}) => {
    const res = await authedFetch(`${API_BASE}/messaging/start-chat-with-lead`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-workspace-id': workspaceId },
      body: JSON.stringify({ workspaceId, leadId, ...data }),
    });
    return res.json();
  },

  // Omnichannel Hub (Phase 4)
  getConversations: async (workspaceId, params = {}) => {
    const query = new URLSearchParams(params).toString();
    const res = await authedFetch(`${API_BASE}/messaging/conversations/${workspaceId}?${query}`, {
      headers: { 'x-workspace-id': workspaceId },
    });
    return res.json();
  },
  syncScrapedLeads: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/messaging/sync-scraped-leads/${workspaceId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-workspace-id': workspaceId },
    });
    return res.json();
  },
  bulkDispatchOutreach: async ({ workspaceId, leadIds, channel = 'AUTO', customPrompt = '' }) => {
    const res = await authedFetch(`${API_BASE}/messaging/bulk-dispatch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-workspace-id': workspaceId },
      body: JSON.stringify({ workspaceId, leadIds, channel, customPrompt }),
    });
    return res.json();
  },
  getConversationMessages: async (conversationId) => {
    const res = await authedFetch(`${API_BASE}/messaging/conversations/${conversationId}/messages`);
    return res.json();
  },
  sendMessage: async (messageData) => {
    const res = await authedFetch(`${API_BASE}/messaging/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(messageData),
    });
    return res.json();
  },
  simulateInbound: async (simulationData) => {
    const res = await authedFetch(`${API_BASE}/messaging/simulate-inbound`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(simulationData),
    });
    return res.json();
  },
  getAiSuggestion: async (data) => {
    const res = await authedFetch(`${API_BASE}/messaging/ai-suggest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  getSequences: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/messaging/sequences/${workspaceId}`);
    return res.json();
  },
  enrollInSequence: async (workspaceId, leadId, sequenceId) => {
    const res = await authedFetch(`${API_BASE}/messaging/sequences/${workspaceId}/enroll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ leadId, sequenceId }),
    });
    return res.json();
  },

  // WhatsApp Templates & Omnichannel Collaboration
  getWhatsAppTemplates: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/messaging/templates/${workspaceId}`, {
      headers: { 'x-workspace-id': workspaceId },
    });
    return res.json();
  },
  initWhatsAppStarterPack: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/messaging/templates/init-starter-pack`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-workspace-id': workspaceId },
    });
    return res.json();
  },
  generateCustomTemplate: async (data) => {
    const res = await authedFetch(`${API_BASE}/messaging/templates/generate-custom`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-workspace-id': data.workspaceId },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  preflightPhoneCheck: async (phone) => {
    const res = await authedFetch(`${API_BASE}/messaging/preflight-check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone }),
    });
    return res.json();
  },
  takeoverConversation: async (conversationId, data = {}) => {
    const res = await authedFetch(`${API_BASE}/messaging/conversations/${conversationId}/takeover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  addConversationNote: async (conversationId, noteData) => {
    const res = await authedFetch(`${API_BASE}/messaging/conversations/${conversationId}/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(noteData),
    });
    return res.json();
  },
  dispatchCeoDigest: async (workspaceId, phone) => {
    const res = await authedFetch(`${API_BASE}/messaging/ceo-digest/dispatch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-workspace-id': workspaceId },
      body: JSON.stringify({ workspaceId, phone }),
    });
    return res.json();
  },

  // Voice Studio (Phase 5)
  getCalls: async (workspaceId, params = {}) => {
    const query = new URLSearchParams(params).toString();
    const res = await authedFetch(`${API_BASE}/voice/calls/${workspaceId}?${query}`, {
      headers: { 'x-workspace-id': workspaceId },
    });
    return res.json();
  },
  getActiveCalls: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/voice/calls/active/${workspaceId}`, {
      headers: { 'x-workspace-id': workspaceId },
    });
    return res.json();
  },
  getCallDetail: async (callId) => {
    const res = await authedFetch(`${API_BASE}/voice/calls/detail/${callId}`);
    return res.json();
  },
  dispatchCall: async (data) => {
    const res = await authedFetch(`${API_BASE}/voice/dispatch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  triggerExotelCall: async (data) => {
    const res = await authedFetch(`${API_BASE}/voice/exotel/call`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  takeOverCall: async (callId, repName) => {
    const res = await authedFetch(`${API_BASE}/voice/calls/${callId}/takeover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repName }),
    });
    return res.json();
  },
  whisperToCall: async (callId, whisperMessage) => {
    const res = await authedFetch(`${API_BASE}/voice/calls/${callId}/whisper`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ whisperMessage }),
    });
    return res.json();
  },
  endCall: async (callId) => {
    const res = await authedFetch(`${API_BASE}/voice/calls/${callId}/end`, {
      method: 'POST',
    });
    return res.json();
  },
  analyzeCall: async (callId) => {
    const res = await authedFetch(`${API_BASE}/voice/calls/${callId}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    return res.json();
  },
  generateVoiceScript: async (data) => {
    const res = await authedFetch(`${API_BASE}/voice/generate-script`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  getVoiceToken: async (identity, workspaceId) => {
    const res = await authedFetch(`${API_BASE}/voice/token?identity=${identity || 'rep'}&workspaceId=${workspaceId}`);
    return res.json();
  },
  getVoiceConfig: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/voice/config/${workspaceId}`);
    return res.json();
  },
  updateVoiceConfig: async (workspaceId, config) => {
    const res = await authedFetch(`${API_BASE}/voice/config/${workspaceId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config),
    });
    return res.json();
  },
  triggerSpeedToLead: async (leadId, workspaceId) => {
    const res = await authedFetch(`${API_BASE}/voice/speed-to-lead`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ leadId, workspaceId }),
    });
    return res.json();
  },
  simulateLiveCall: async (workspaceId, leadId) => {
    const res = await authedFetch(`${API_BASE}/voice/simulate-live-call`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, leadId }),
    });
    return res.json();
  },

  // Social Media Studio (Phase 6)
  getSocialPosts: async (workspaceId, params = {}) => {
    const query = new URLSearchParams(params).toString();
    const res = await authedFetch(`${API_BASE}/social/posts/${workspaceId}?${query}`);
    return res.json();
  },
  generateReel: async (workspaceId, data = {}) => {
    const res = await authedFetch(`${API_BASE}/social/generate-reel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, ...data }),
    });
    return res.json();
  },
  generateGraphics: async (workspaceId, data = {}) => {
    const res = await authedFetch(`${API_BASE}/social/generate-graphics`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, ...data }),
    });
    return res.json();
  },
  generate30Days: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/social/generate-30-days`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId }),
    });
    return res.json();
  },
  scheduleSocialPost: async (postData) => {
    const res = await authedFetch(`${API_BASE}/social/schedule`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(postData),
    });
    return res.json();
  },
  approveSocialPost: async (postId) => {
    const res = await authedFetch(`${API_BASE}/social/posts/${postId}/approve`, {
      method: 'POST',
    });
    return res.json();
  },
  publishSocialPostNow: async (postId) => {
    const res = await authedFetch(`${API_BASE}/social/posts/${postId}/publish-now`, {
      method: 'POST',
    });
    return res.json();
  },
  getSocialConfig: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/social/config/${workspaceId}`);
    return res.json();
  },
  updateSocialConfig: async (workspaceId, config) => {
    const res = await authedFetch(`${API_BASE}/social/config/${workspaceId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config),
    });
    return res.json();
  },
  getSocialIntegrationsStatus: async (workspaceId) => {
    const wsId = workspaceId || authStorage.getActiveWsId();
    const res = await authedFetch(`${API_BASE}/social/integrations/status`, {
      headers: getAuthHeaders({ 'x-workspace-id': wsId }),
    });
    return res.json();
  },
  uploadSocialMedia: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await authedFetch(`${API_BASE}/social/upload`, {
      method: 'POST',
      body: formData,
    });
    return res.json();
  },
  createCustomSocialPost: async (postData) => {
    const res = await authedFetch(`${API_BASE}/social/create-custom`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(postData),
    });
    return res.json();
  },
  generateFromPrompt: async (promptData) => {
    const res = await authedFetch(`${API_BASE}/social/generate-from-prompt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(promptData),
    });
    return res.json();
  },
  rescheduleSocialPost: async (postId, scheduledAt) => {
    const res = await authedFetch(`${API_BASE}/social/posts/${postId}/reschedule`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scheduledAt }),
    });
    return res.json();
  },

  // Ads & Meta Campaign Manager (Phase 7: Autonomous Paid Ad Manager)
  getAdCampaigns: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/ads/campaigns/${workspaceId}`);
    return res.json();
  },
  getAdMetrics: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/ads/metrics/${workspaceId}`);
    return res.json();
  },
  getAdLogs: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/ads/logs/${workspaceId}`);
    return res.json();
  },
  createAdCampaign: async (campaignData) => {
    const res = await authedFetch(`${API_BASE}/ads/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(campaignData),
    });
    return res.json();
  },
  toggleAdCampaign: async (campaignId) => {
    const res = await authedFetch(`${API_BASE}/ads/campaigns/${campaignId}/toggle`, {
      method: 'POST',
    });
    return res.json();
  },
  updateCampaignBudget: async (campaignId, dailyBudget) => {
    const res = await authedFetch(`${API_BASE}/ads/campaigns/${campaignId}/update-budget`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dailyBudget }),
    });
    return res.json();
  },
  simulateOptimizer: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/ads/simulate-optimizer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId }),
    });
    return res.json();
  },
  sendServerCapiConversion: async (conversionData) => {
    const res = await authedFetch(`${API_BASE}/ads/conversions/capi`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(conversionData),
    });
    return res.json();
  },
  boostPostToAds: async (boostData) => {
    const wsId = boostData?.workspaceId || authStorage.getActiveWsId();
    const res = await authedFetch(`${API_BASE}/ads/boost-post`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', 'x-workspace-id': wsId }),
      body: JSON.stringify(boostData),
    });
    return res.json();
  },
  generateCampaignAi: async (params) => {
    const res = await authedFetch(`${API_BASE}/ads/generate-campaign-ai`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    return res.json();
  },
  approveAndLaunchCampaign: async (params) => {
    const res = await authedFetch(`${API_BASE}/ads/approve-and-launch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    return res.json();
  },
  generateVisualAsset: async (params) => {
    const res = await authedFetch(`${API_BASE}/ads/generate-visual`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    return res.json();
  },
  leadAutoFollowup: async (params) => {
    const res = await authedFetch(`${API_BASE}/ads/lead-auto-followup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    return res.json();
  },
  triggerSelfHeal: async (creativeId, rejectionCode, policyDetails) => {
    const res = await authedFetch(`${API_BASE}/ads/self-heal/trigger`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ creativeId, rejectionCode, policyDetails }),
    });
    return res.json();
  },
  simulateSelfHeal: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/ads/self-heal/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId }),
    });
    return res.json();
  },
  auditStoreForShopping: async (storeUrl) => {
    const res = await authedFetch(`${API_BASE}/ads/google/audit-store`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeUrl }),
    });
    return res.json();
  },
  syncMetaLeads: async (workspaceId, campaignId) => {
    const res = await authedFetch(`${API_BASE}/ads/sync-leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, campaignId }),
    });
    return res.json();
  },

  // =========================================================================
  // Phase 8: Calendar Sync & Telecom / Email Deliverability Safeguards
  // =========================================================================

  // 1. Calendar Service
  getCalendarSlots: async (workspaceId, params = {}) => {
    const q = new URLSearchParams({ workspaceId, ...params });
    const res = await authedFetch(`${API_BASE}/calendar/slots?${q.toString()}`);
    return res.json();
  },
  bookAppointment: async (appointmentData) => {
    const res = await authedFetch(`${API_BASE}/calendar/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(appointmentData),
    });
    return res.json();
  },
  getAppointments: async (workspaceId, params = {}) => {
    const q = new URLSearchParams({ workspaceId, ...params });
    const res = await authedFetch(`${API_BASE}/calendar/appointments?${q.toString()}`);
    return res.json();
  },
  updateAppointment: async (id, data) => {
    const res = await authedFetch(`${API_BASE}/calendar/appointments/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  getCalendarConfig: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/calendar/config?workspaceId=${workspaceId}`);
    return res.json();
  },
  connectGoogleCalendar: async (data) => {
    const res = await authedFetch(`${API_BASE}/calendar/google/connect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  connectCalCom: async (data) => {
    const res = await authedFetch(`${API_BASE}/calendar/calcom/connect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  triggerCalendarReminders: async () => {
    const res = await authedFetch(`${API_BASE}/calendar/reminders/process`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    return res.json();
  },

  // 2. Deliverability & Compliance Safeguards
  getWarmupDomains: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/compliance/warmup/domains?workspaceId=${workspaceId}`);
    return res.json();
  },
  addWarmupDomain: async (domainData) => {
    const res = await authedFetch(`${API_BASE}/compliance/warmup/domains`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(domainData),
    });
    return res.json();
  },
  auditWarmupDomain: async (domainId) => {
    const res = await authedFetch(`${API_BASE}/compliance/warmup/audit/${domainId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    return res.json();
  },
  simulateWarmupStep: async (domainId) => {
    const res = await authedFetch(`${API_BASE}/compliance/warmup/simulate-step/${domainId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    return res.json();
  },
  deleteWarmupDomain: async (domainId) => {
    const res = await authedFetch(`${API_BASE}/compliance/warmup/domains/${domainId}`, {
      method: 'DELETE',
    });
    return res.json();
  },
  getA2PRegistration: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/compliance/a2p?workspaceId=${workspaceId}`);
    return res.json();
  },
  submitA2PRegistration: async (data) => {
    const res = await authedFetch(`${API_BASE}/compliance/a2p/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  getDncList: async (workspaceId, params = {}) => {
    const q = new URLSearchParams({ workspaceId, ...params });
    const res = await authedFetch(`${API_BASE}/compliance/dnc?${q.toString()}`);
    return res.json();
  },
  addToDnc: async (data) => {
    const res = await authedFetch(`${API_BASE}/compliance/dnc/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  checkDnc: async (workspaceId, phone, email) => {
    const res = await authedFetch(`${API_BASE}/compliance/dnc/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, phone, email }),
    });
    return res.json();
  },
  scrubDncContacts: async (workspaceId, contacts) => {
    const res = await authedFetch(`${API_BASE}/compliance/dnc/scrub`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, contacts }),
    });
    return res.json();
  },
  removeFromDnc: async (dncId) => {
    const res = await authedFetch(`${API_BASE}/compliance/dnc/${dncId}`, {
      method: 'DELETE',
    });
    return res.json();
  },

  // =========================================================================
  // Phase 9: Autonomous AI Company & Multi-Agent C-Suite Orchestration
  // =========================================================================

  getAICompanyStatus: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/ai-company/status?workspaceId=${workspaceId}`);
    return res.json();
  },
  getAICompanyActivities: async (workspaceId, params = {}) => {
    const q = new URLSearchParams({ workspaceId, ...params });
    const res = await authedFetch(`${API_BASE}/ai-company/activities?${q.toString()}`);
    return res.json();
  },
  getCeoBriefings: async (workspaceId, params = {}) => {
    const q = new URLSearchParams({ workspaceId, ...params });
    const res = await authedFetch(`${API_BASE}/ai-company/briefings?${q.toString()}`);
    return res.json();
  },
  generateCeoBriefing: async (data) => {
    const res = await authedFetch(`${API_BASE}/ai-company/briefings/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  decideCeoProposal: async (data) => {
    const res = await authedFetch(`${API_BASE}/ai-company/proposals/decision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  simulateObjectionFeedback: async (data) => {
    const res = await authedFetch(`${API_BASE}/ai-company/simulate-objection`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  // =========================================================================
  // Phase 10: Dual-Mode Switch (Tool Mode vs AI Company) & Dynamic Pricing
  // =========================================================================

  getBillingSummary: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/billing/summary?workspaceId=${workspaceId}`);
    return res.json();
  },
  estimateTeamSizing: async (data) => {
    const res = await authedFetch(`${API_BASE}/billing/estimate-team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  // Dynamic Super Admin Pricing Plans
  getPricingPlans: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    const res = await authedFetch(`${API_BASE}/billing/plans?${query}`);
    return res.json();
  },
  createPricingPlan: async (planData) => {
    const res = await authedFetch(`${API_BASE}/billing/plans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(planData),
    });
    return res.json();
  },
  updatePricingPlan: async (id, planData) => {
    const res = await authedFetch(`${API_BASE}/billing/plans/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(planData),
    });
    return res.json();
  },
  deletePricingPlan: async (id, hardDelete = false) => {
    const res = await authedFetch(`${API_BASE}/billing/plans/${id}?hardDelete=${hardDelete}`, {
      method: 'DELETE',
    });
    return res.json();
  },
  switchOperatingMode: async (data) => {
    const res = await authedFetch(`${API_BASE}/billing/switch-mode`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  hireAgent: async (data) => {
    const res = await authedFetch(`${API_BASE}/billing/hire-agent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  estimateTeam: async (data) => {
    const res = await authedFetch(`${API_BASE}/billing/estimate-team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  getPlatformConfig: async () => {
    const res = await authedFetch(`${API_BASE}/billing/platform-config`);
    return res.json();
  },
  updatePlatformConfig: async (data) => {
    const res = await authedFetch(`${API_BASE}/billing/platform-config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  testIntegrationPing: async (provider, credentials = null) => {
    const res = await authedFetch(`${API_BASE}/billing/test-integration-ping`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, credentials }),
    });
    return res.json();
  },
  evaluateFinOps: async () => {
    const res = await authedFetch(`${API_BASE}/billing/finops/evaluate`);
    return res.json();
  },
  applyFinOpsRates: async () => {
    const res = await authedFetch(`${API_BASE}/billing/finops/apply-rates`, {
      method: 'POST',
    });
    return res.json();
  },
  getWholesaleTelemetry: async () => {
    const res = await authedFetch(`${API_BASE}/billing/wholesale-telemetry`);
    return res.json();
  },
  refreshWholesaleTelemetry: async () => {
    const res = await authedFetch(`${API_BASE}/billing/wholesale-telemetry/refresh`, {
      method: 'POST',
    });
    return res.json();
  },

  // AI LLM Control Plane (Super Admin)
  getLlmConfig: async () => {
    const res = await authedFetch(`${API_BASE}/billing/llm-config`);
    return res.json();
  },
  updateLlmConfig: async (data) => {
    const res = await authedFetch(`${API_BASE}/billing/llm-config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  discoverLlmModels: async (provider) => {
    const res = await authedFetch(`${API_BASE}/billing/llm-config/discover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider }),
    });
    return res.json();
  },
  testLlmConnection: async (data) => {
    const res = await authedFetch(`${API_BASE}/billing/llm-config/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  getLlmUsageTelemetry: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    const res = await authedFetch(`${API_BASE}/billing/llm-usage${query ? `?${query}` : ''}`);
    return res.json();
  },

  // Strategy & Website Scanner
  getStrategy: async (workspaceId) => {
    const token = authStorage.getToken();
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (workspaceId) headers['x-workspace-id'] = workspaceId;

    const res = await authedFetch(`${API_BASE}/strategy/${workspaceId}`, { headers });
    return res.json();
  },
  updateStrategy: async (strategyId, data) => {
    const token = authStorage.getToken();
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await authedFetch(`${API_BASE}/strategy/${strategyId}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(data),
    });
    return res.json();
  },
  updateStepStatus: async (strategyId, phaseIndex, status) => {
    const token = authStorage.getToken();
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await authedFetch(`${API_BASE}/strategy/${strategyId}/step`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ phaseIndex, status }),
    });
    return res.json();
  },
  toggleChannel: async (strategyId, channelName, enabled) => {
    const token = authStorage.getToken();
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await authedFetch(`${API_BASE}/strategy/${strategyId}/channels`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ channelName, enabled }),
    });
    return res.json();
  },

  // Visual Representation & Autonomous Pitch Deck Generator
  generateVisualImage: async (data) => {
    const res = await authedFetch(`${API_BASE}/visual/generate-image`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  generatePitchDeck: async (data) => {
    const res = await authedFetch(`${API_BASE}/visual/generate-deck`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  downloadPptxFile: async (strategy) => {
    const res = await authedFetch(`${API_BASE}/visual/download-pptx`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ strategy }),
    });
    if (!res.ok) throw new Error('Failed to generate PPTX');
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const cleanName = (strategy?.businessName || 'Business').replace(/[^a-zA-Z0-9_-]/g, '_');
    a.download = `${cleanName}_GTM_Strategy_Pitch_Deck.pptx`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
    return { success: true };
  },
  getFunnelFlow: async (data) => {
    const res = await authedFetch(`${API_BASE}/visual/funnel-flow`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  getVisualToolsStatus: async () => {
    const res = await authedFetch(`${API_BASE}/visual/tools-status`);
    return res.json();
  },

  // Phase 4: Client Self-Serve Channel Integration Wizard (Multi-Tenancy)
  getWorkspaceIntegrations: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/integrations/${workspaceId}`);
    return res.json();
  },
  connectChannelOAuth: async (data) => {
    const res = await authedFetch(`${API_BASE}/integrations/oauth/connect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  pingChannelIntegration: async (workspaceId, serviceName) => {
    const res = await authedFetch(`${API_BASE}/integrations/ping`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, serviceName }),
    });
    return res.json();
  },
  disconnectChannelIntegration: async (workspaceId, serviceName) => {
    const res = await authedFetch(`${API_BASE}/integrations/disconnect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, serviceName }),
    });
    return res.json();
  },

  // Phase 5: Autonomous Daily Executive Briefings & 1-Click Action Cards
  getLatestBriefing: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/briefings/latest/${workspaceId}`);
    return res.json();
  },
  generateBriefing: async (data) => {
    const res = await authedFetch(`${API_BASE}/briefings/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  getGlobalBriefing: async () => {
    const res = await authedFetch(`${API_BASE}/briefings/global`);
    return res.json();
  },
  executeActionCard: async (data) => {
    const res = await authedFetch(`${API_BASE}/briefings/actions/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  // Phase 6: Ultra-Fast Dynamic Landing Page Personalization (Geo-IP & Visitor Intent)
  getGeoPersonalization: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    const res = await authedFetch(`${API_BASE}/public/personalization?${query}`);
    return res.json();
  },

  // Phase 7: Two-Sided Trade Engine & "No-Website" Onboarding System
  onboardWithoutWebsite: async (data) => {
    const token = authStorage.getToken();
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await authedFetch(`${API_BASE}/strategy/onboard-no-website`, {
      method: 'POST',
      headers,
      body: JSON.stringify(data),
    });
    return res.json();
  },

  // Phase 8: Autonomous SEO, AEO & Domain Authority Backlink Engine
  checkEmailSpam: async (emailText, subject = '') => {
    const res = await authedFetch(`${API_BASE}/seo-tools/spam-checker`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emailText, subject }),
    });
    return res.json();
  },
  calculateIcp: async (industry, productDescription = '') => {
    const res = await authedFetch(`${API_BASE}/seo-tools/icp-calculator`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ industry, productDescription }),
    });
    return res.json();
  },
  testDomainDns: async (domain) => {
    const res = await authedFetch(`${API_BASE}/seo-tools/dns-lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ domain }),
    });
    return res.json();
  },
  getAeoPack: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/seo-tools/aeo-pack/${workspaceId}`);
    return res.json();
  },
  getMasterVyuhoxSchema: async () => {
    const res = await authedFetch(`${API_BASE}/seo-tools/master-schema`);
    return res.json();
  },
  getDigitalPrPitches: async (workspaceId = null) => {
    const url = workspaceId ? `${API_BASE}/seo-tools/digital-pr/pitches?workspaceId=${workspaceId}` : `${API_BASE}/seo-tools/digital-pr/pitches`;
    const res = await authedFetch(url);
    return res.json();
  },
  generateDigitalPrPitch: async (pitchId, founderInfo = null, workspaceId = null) => {
    const res = await authedFetch(`${API_BASE}/seo-tools/digital-pr/generate-pitch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pitchId, founderInfo, workspaceId }),
    });
    return res.json();
  },
  submitDigitalPrPitch: async (pitchId) => {
    const res = await authedFetch(`${API_BASE}/seo-tools/digital-pr/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pitchId }),
    });
    return res.json();
  },
  markAcceptedDigitalPrPitch: async (pitchId, backlinkUrl = '') => {
    const res = await authedFetch(`${API_BASE}/seo-tools/digital-pr/mark-accepted`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pitchId, backlinkUrl }),
    });
    return res.json();
  },
  toggleAeoAutoPilot: async (workspaceId, enabled) => {
    const res = await authedFetch(`${API_BASE}/seo-tools/auto-pilot/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, enabled }),
    });
    return res.json();
  },
  oneClickLaunchSeo: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/seo-tools/one-click-launch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId }),
    });
    return res.json();
  },
  // WP-06: Live SEO & AEO Studio Audits & Campaign Handoff
  runSeoAudit: async (workspaceId, url = '') => {
    const res = await authedFetch(`${API_BASE}/seo/audit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, url }),
    });
    return res.json();
  },
  getSeoAudits: async (workspaceId, limit = 20) => {
    const res = await authedFetch(`${API_BASE}/seo/audits/${workspaceId}?limit=${limit}`);
    return res.json();
  },
  generateClusterCampaign: async (auditId, workspaceId, clusterIndex = 0) => {
    const res = await authedFetch(`${API_BASE}/seo/audits/${auditId}/generate-cluster-campaign`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, clusterIndex }),
    });
    return res.json();
  },
  // Universal Business Market Intelligence Radar
  getMarketRadar: async () => {
    return safeFetchJson(`${API_BASE}/strategy/market-radar`);
  },
  sweepMarketRadar: async () => {
    return safeFetchJson(`${API_BASE}/strategy/market-radar/sweep`, { method: 'POST' });
  },
  // Multi-Persona Voiceover Studio
  getVoices: async () => {
    return safeFetchJson(`${API_BASE}/social/voices`);
  },
  previewVoice: async (voiceId, text = '') => {
    return safeFetchJson(`${API_BASE}/social/voices/preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ voiceId, text }),
    });
  },
  // Complete Corporate Roles & Workforce Taxonomy
  getEmployeeRoles: async () => {
    return safeFetchJson(`${API_BASE}/strategy/employee-roles`);
  },
  // SANJAYA - Autonomous AI Voice Commander
  sendSanjayaCommand: async (commandText, workspaceId, sessionId = null, customParams = {}, uiContext = null) => {
    return safeFetchJson(`${API_BASE}/sanjaya/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ commandText, workspaceId, sessionId, customParams, uiContext }),
    });
  },
  getSanjayaSuggestions: async (workspaceId = null) => {
    const query = workspaceId ? `?workspaceId=${encodeURIComponent(workspaceId)}` : '';
    return safeFetchJson(`${API_BASE}/sanjaya/suggestions${query}`);
  },
  getSanjayaWelcome: async (workspaceId = null) => {
    const query = workspaceId ? `?workspaceId=${encodeURIComponent(workspaceId)}` : '';
    return safeFetchJson(`${API_BASE}/sanjaya/welcome${query}`);
  },
  getSanjayaProactiveBrief: async (workspaceId = null) => {
    const query = workspaceId ? `?workspaceId=${encodeURIComponent(workspaceId)}` : '';
    return safeFetchJson(`${API_BASE}/sanjaya/proactive-brief${query}`);
  },

  // Super Admin GTM Governance APIs (4 Pillars)
  getAdminMetrics: async () => {
    return safeFetchJson(`${API_BASE}/billing/admin-metrics`);
  },
  getTenants: async () => {
    return safeFetchJson(`${API_BASE}/billing/tenants`);
  },
  injectWalletCredit: async (payload) => {
    return safeFetchJson(`${API_BASE}/billing/inject-wallet-credit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },
  getOnboardingDropoffs: async () => {
    return safeFetchJson(`${API_BASE}/billing/onboarding-dropoffs`);
  },
  getInfrastructureHealth: async () => {
    return safeFetchJson(`${API_BASE}/billing/infrastructure-health`);
  },
  getAuditLogs: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return safeFetchJson(`${API_BASE}/billing/audit-logs?${query}`);
  },
  updateCircuitBreakers: async (payload) => {
    return safeFetchJson(`${API_BASE}/billing/circuit-breakers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },
  updateGlobalDnc: async (payload) => {
    return safeFetchJson(`${API_BASE}/billing/global-dnc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },
  updateAnnouncement: async (payload) => {
    return safeFetchJson(`${API_BASE}/billing/announcement`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },
  getSupportTickets: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return safeFetchJson(`${API_BASE}/support/tickets?${query}`);
  },
  updateSupportTicket: async (ticketId, payload) => {
    return safeFetchJson(`${API_BASE}/support/tickets/${ticketId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },
  authorizeSanjayaAction: async (actionId, idempotencyKey = null, workspaceId = null) => {
    const payload = typeof actionId === 'object' && actionId !== null
      ? actionId
      : {
          actionId,
          ...(idempotencyKey ? { idempotencyKey } : {}),
          ...(workspaceId ? { workspaceId } : {}),
        };
    const headers = { 'Content-Type': 'application/json' };
    if (payload.idempotencyKey) {
      headers['idempotency-key'] = payload.idempotencyKey;
    }
    return safeFetchJson(`${API_BASE}/sanjaya/authorize-action`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
  },
  getSanjayaHistory: async (workspaceId) => {
    return safeFetchJson(`${API_BASE}/sanjaya/history?workspaceId=${encodeURIComponent(workspaceId)}`, {
      headers: { 'x-workspace-id': workspaceId },
    });
  },
  startNewSanjayaSession: async (workspaceId) => {
    return safeFetchJson(`${API_BASE}/sanjaya/session/new`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-workspace-id': workspaceId },
      body: JSON.stringify({ workspaceId }),
    });
  },
  updateSanjayaGovernance: async (workspaceId, payload) => {
    return safeFetchJson(`${API_BASE}/sanjaya/governance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-workspace-id': workspaceId },
      body: JSON.stringify({ ...payload, workspaceId }),
    });
  },
  transcribeSanjayaAudio: async (workspaceId, audioBlob, mimeType = 'audio/webm', languageHint = 'auto') => {
    const formData = new FormData();
    const ext = mimeType.includes('mp4') ? 'mp4' : mimeType.includes('wav') ? 'wav' : 'webm';
    formData.append('audio', audioBlob, `speech_${Date.now()}.${ext}`);
    formData.append('workspaceId', workspaceId);
    if (languageHint && languageHint !== 'auto') {
      formData.append('languageHint', languageHint);
    }

    const res = await authedFetch(`${API_BASE}/sanjaya/transcribe-audio`, {
      method: 'POST',
      body: formData,
    });
    return res.json();
  },
  uploadSupportAttachment: async (formData) => {
    const res = await authedFetch(`${API_BASE}/support/upload`, {
      method: 'POST',
      body: formData,
    });
    return res.json();
  },

  // Autonomous AI Software Organization (Evolution Engine)
  getEvolutionStatus: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/evolution/status`, {
      headers: getAuthHeaders(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
    });
    return res.json();
  },
  getEvolutionProject: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/evolution/project`, {
      headers: getAuthHeaders(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
    });
    return res.json();
  },
  updateEvolutionProject: async (workspaceId, data) => {
    const res = await authedFetch(`${API_BASE}/evolution/project`, {
      method: 'PUT',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}) }),
      body: JSON.stringify(data),
    });
    return res.json();
  },
  getEvolutionDigitalTwin: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/evolution/digital-twin`, {
      headers: getAuthHeaders(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
    });
    return res.json();
  },
  rescanEvolutionDigitalTwin: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/evolution/digital-twin/rescan`, {
      method: 'POST',
      headers: getAuthHeaders(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
    });
    return res.json();
  },
  getEvolutionCycle: async (workspaceId, cycleId) => {
    const res = await authedFetch(`${API_BASE}/evolution/cycle/${cycleId}`, {
      headers: getAuthHeaders(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
    });
    return res.json();
  },
  startEvolutionCycle: async (workspaceId, payload = {}) => {
    const res = await authedFetch(`${API_BASE}/evolution/cycle/start`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}) }),
      body: JSON.stringify(payload),
    });
    return res.json();
  },
  runEvolutionResearch: async (workspaceId, cycleId) => {
    const res = await authedFetch(`${API_BASE}/evolution/stage/research`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}) }),
      body: JSON.stringify({ cycleId }),
    });
    return res.json();
  },
  decideEvolutionCheckpoint1: async (workspaceId, payload) => {
    const res = await authedFetch(`${API_BASE}/evolution/checkpoint/1/decide`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}) }),
      body: JSON.stringify(payload),
    });
    return res.json();
  },
  decideEvolutionCheckpoint2: async (workspaceId, payload) => {
    const res = await authedFetch(`${API_BASE}/evolution/checkpoint/2/decide`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}) }),
      body: JSON.stringify(payload),
    });
    return res.json();
  },
  authorizeEvolutionRelease: async (workspaceId, payload) => {
    const res = await authedFetch(`${API_BASE}/evolution/release-gate/authorize`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}) }),
      body: JSON.stringify(payload),
    });
    return res.json();
  },
  getEvolutionDocuments: async (workspaceId, cycleId, department) => {
    let url = `${API_BASE}/evolution/documents`;
    const params = new URLSearchParams();
    if (cycleId) params.append('cycleId', cycleId);
    if (department) params.append('department', department);
    if (params.toString()) url += `?${params.toString()}`;

    const res = await authedFetch(url, {
      headers: getAuthHeaders(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
    });
    return res.json();
  },
  getEvolutionDocument: async (workspaceId, docId) => {
    const res = await authedFetch(`${API_BASE}/evolution/documents/${docId}`, {
      headers: getAuthHeaders(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
    });
    return res.json();
  },
  updateEvolutionDocument: async (workspaceId, docId, payload) => {
    const res = await authedFetch(`${API_BASE}/evolution/documents/${docId}`, {
      method: 'PUT',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}) }),
      body: JSON.stringify(payload),
    });
    return res.json();
  },
  getEvolutionCouncilSession: async (workspaceId, cycleId) => {
    const res = await authedFetch(`${API_BASE}/evolution/council-session/${cycleId}`, {
      headers: getAuthHeaders(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
    });
    return res.json();
  },
  getEvolutionTasks: async (workspaceId, cycleId) => {
    const res = await authedFetch(`${API_BASE}/evolution/tasks/${cycleId}`, {
      headers: getAuthHeaders(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
    });
    return res.json();
  },
  getEvolutionDefects: async (workspaceId, cycleId) => {
    const res = await authedFetch(`${API_BASE}/evolution/defects/${cycleId}`, {
      headers: getAuthHeaders(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
    });
    return res.json();
  },
  getEvolutionAgents: async (workspaceId) => {
    const res = await authedFetch(`${API_BASE}/evolution/agents`, {
      headers: getAuthHeaders(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
    });
    return res.json();
  },
  getEvolutionMessages: async (workspaceId, cycleId) => {
    const res = await authedFetch(`${API_BASE}/evolution/messages/${cycleId}`, {
      headers: getAuthHeaders(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
    });
    return res.json();
  },

  // WP-05: Brand Voice & Proof Library
  getBrandVoiceAndProof: async (workspaceId) => {
    return safeFetchJson(`${API_BASE}/strategy/brand-voice/${workspaceId}`, {
      headers: getAuthHeaders(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
    });
  },
  updateBrandVoiceAndProof: async (workspaceId, data) => {
    return safeFetchJson(`${API_BASE}/strategy/brand-voice/${workspaceId}`, {
      method: 'PUT',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}) }),
      body: JSON.stringify(data || {}),
    });
  },

  // WP-05: One-Brief Multi-Channel Campaign Orchestrator
  generateOneBriefCampaign: async (payload) => {
    const wsId = payload?.workspaceId;
    return safeFetchJson(`${API_BASE}/sanjaya/one-brief-campaign`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(wsId ? { 'x-workspace-id': wsId } : {}) }),
      body: JSON.stringify(payload || {}),
    });
  },

  // WP-05: Live LLM Deal & Objection Coaching
  getLeadAiCoach: async (leadId, workspaceId) => {
    return safeFetchJson(`${API_BASE}/leads/${leadId}/ai-coach`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}) }),
      body: JSON.stringify({ workspaceId }),
    });
  },

  // WP-05.5: Multi-Provider Media Engine & Super Admin AI Vault
  getAdminMediaConfig: async () => {
    return safeFetchJson(`${API_BASE}/admin/media-config`, {
      headers: getAuthHeaders(),
    });
  },
  updateAdminMediaConfig: async (payload) => {
    return safeFetchJson(`${API_BASE}/admin/media-config`, {
      method: 'PUT',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload || {}),
    });
  },
  testAdminMediaProvider: async (provider, model) => {
    return safeFetchJson(`${API_BASE}/admin/media-config/test-provider`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ provider, model }),
    });
  },

  // WP-05.5: Visual Brand Kit
  getVisualBrandKit: async (workspaceId) => {
    return safeFetchJson(`${API_BASE}/strategy/visual-brand-kit/${workspaceId}`, {
      headers: getAuthHeaders(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
    });
  },
  updateVisualBrandKit: async (workspaceId, payload) => {
    return safeFetchJson(`${API_BASE}/strategy/visual-brand-kit/${workspaceId}`, {
      method: 'PUT',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}) }),
      body: JSON.stringify(payload || {}),
    });
  },

  // WP-05.5: Visual Media Generation & Canva Connect
  generateVisualImage: async (payload) => {
    const wsId = payload?.workspaceId;
    return safeFetchJson(`${API_BASE}/visual/generate-image`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(wsId ? { 'x-workspace-id': wsId } : {}) }),
      body: JSON.stringify(payload || {}),
    });
  },
  generateVisualVideo: async (payload) => {
    const wsId = payload?.workspaceId;
    return safeFetchJson(`${API_BASE}/visual/generate-video`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(wsId ? { 'x-workspace-id': wsId } : {}) }),
      body: JSON.stringify(payload || {}),
    });
  },
  generateVoiceover: async (payload) => {
    const wsId = payload?.workspaceId;
    return safeFetchJson(`${API_BASE}/visual/generate-voiceover`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(wsId ? { 'x-workspace-id': wsId } : {}) }),
      body: JSON.stringify(payload || {}),
    });
  },
  getCanvaTemplates: async (workspaceId) => {
    return safeFetchJson(`${API_BASE}/visual/canva/templates?workspaceId=${workspaceId}`, {
      headers: getAuthHeaders(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
    });
  },
  autofillCanvaTemplate: async (payload) => {
    const wsId = payload?.workspaceId;
    return safeFetchJson(`${API_BASE}/visual/canva/autofill`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(wsId ? { 'x-workspace-id': wsId } : {}) }),
      body: JSON.stringify(payload || {}),
    });
  },

  // WP-05.5: Workspace Media Library Assets
  getWorkspaceAssets: async (params = {}) => {
    const wsId = params?.workspaceId;
    const query = new URLSearchParams(params).toString();
    return safeFetchJson(`${API_BASE}/assets/workspace?${query}`, {
      headers: getAuthHeaders(wsId ? { 'x-workspace-id': wsId } : {}),
    });
  },

  // WP-05.5: SEO Media Generation
  generateSeoAuditMedia: async (auditId, payload = {}) => {
    const wsId = payload?.workspaceId;
    return safeFetchJson(`${API_BASE}/seo/audits/${auditId}/generate-media`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(wsId ? { 'x-workspace-id': wsId } : {}) }),
      body: JSON.stringify(payload || {}),
    });
  },

  // WP-07: Autonomous Revenue Playbooks & Regional Quotes
  getPlaybookConfig: async (wsId) => {
    return safeFetchJson(`${API_BASE}/playbooks/config`, {
      headers: getAuthHeaders(wsId ? { 'x-workspace-id': wsId } : {}),
    });
  },
  updatePlaybookConfig: async (config, wsId) => {
    return safeFetchJson(`${API_BASE}/playbooks/config`, {
      method: 'PUT',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(wsId ? { 'x-workspace-id': wsId } : {}) }),
      body: JSON.stringify(config || {}),
    });
  },
  getPlaybookLogs: async (params = {}) => {
    const wsId = params?.workspaceId;
    const query = new URLSearchParams(params).toString();
    return safeFetchJson(`${API_BASE}/playbooks/logs?${query}`, {
      headers: getAuthHeaders(wsId ? { 'x-workspace-id': wsId } : {}),
    });
  },
  approvePlaybookLog: async (logId, wsId) => {
    return safeFetchJson(`${API_BASE}/playbooks/logs/${logId}/approve`, {
      method: 'POST',
      headers: getAuthHeaders(wsId ? { 'x-workspace-id': wsId } : {}),
    });
  },
  triggerSpeedToLead: async (leadId, wsId) => {
    return safeFetchJson(`${API_BASE}/playbooks/trigger/speed-to-lead`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(wsId ? { 'x-workspace-id': wsId } : {}) }),
      body: JSON.stringify({ leadId }),
    });
  },
  triggerMissedCall: async (payload, wsId) => {
    return safeFetchJson(`${API_BASE}/playbooks/trigger/missed-call`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(wsId ? { 'x-workspace-id': wsId } : {}) }),
      body: JSON.stringify(payload || {}),
    });
  },
  runDuePlaybookSweeps: async (wsId) => {
    return safeFetchJson(`${API_BASE}/playbooks/run-due-sweeps`, {
      method: 'POST',
      headers: getAuthHeaders(wsId ? { 'x-workspace-id': wsId } : {}),
    });
  },
  getQuotes: async (params = {}) => {
    const wsId = params?.workspaceId;
    const query = new URLSearchParams(params).toString();
    return safeFetchJson(`${API_BASE}/playbooks/quotes?${query}`, {
      headers: getAuthHeaders(wsId ? { 'x-workspace-id': wsId } : {}),
    });
  },
  createQuote: async (payload, wsId) => {
    return safeFetchJson(`${API_BASE}/playbooks/quotes`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(wsId ? { 'x-workspace-id': wsId } : {}) }),
      body: JSON.stringify(payload || {}),
    });
  },
  sendQuote: async (quoteId, wsId) => {
    return safeFetchJson(`${API_BASE}/playbooks/quotes/${quoteId}/send`, {
      method: 'POST',
      headers: getAuthHeaders(wsId ? { 'x-workspace-id': wsId } : {}),
    });
  },
  markQuotePaid: async (quoteId, payload = {}, wsId) => {
    return safeFetchJson(`${API_BASE}/playbooks/quotes/${quoteId}/mark-paid`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(wsId ? { 'x-workspace-id': wsId } : {}) }),
      body: JSON.stringify(payload || {}),
    });
  },
  getVerifiedReviews: async (wsId) => {
    return safeFetchJson(`${API_BASE}/playbooks/reviews`, {
      headers: getAuthHeaders(wsId ? { 'x-workspace-id': wsId } : {}),
    });
  },
  recordVerifiedReview: async (payload, wsId) => {
    return safeFetchJson(`${API_BASE}/playbooks/reviews`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(wsId ? { 'x-workspace-id': wsId } : {}) }),
      body: JSON.stringify(payload || {}),
    });
  },
  sendReceptionistTurn: async (payload, wsId) => {
    return safeFetchJson(`${API_BASE}/playbooks/receptionist/turn`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(wsId ? { 'x-workspace-id': wsId } : {}) }),
      body: JSON.stringify(payload || {}),
    });
  },
  getInstantDiagnosis: async (url) => {
    return safeFetchJson(`${API_BASE}/public/instant-diagnosis`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
  },
  getPublicPricing: async (country = 'IN') => {
    return safeFetchJson(`${API_BASE}/public/pricing?country=${encodeURIComponent(country || 'IN')}`);
  },
  getCrawlerVault: async () => {
    return safeFetchJson(`${API_BASE}/admin/crawler-vault`, {
      headers: getAuthHeaders(),
    });
  },
  updateCrawlerVault: async (payload) => {
    return safeFetchJson(`${API_BASE}/admin/crawler-vault`, {
      method: 'PUT',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload || {}),
    });
  },
  testCrawlerProvider: async (provider) => {
    return safeFetchJson(`${API_BASE}/admin/crawler-vault/test-provider`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ provider }),
    });
  },
  getRegionalPricing: async () => {
    return safeFetchJson(`${API_BASE}/admin/regional-pricing`, {
      headers: getAuthHeaders(),
    });
  },
  updateRegionalPricing: async (payload) => {
    return safeFetchJson(`${API_BASE}/admin/regional-pricing`, {
      method: 'PUT',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload || {}),
    });
  },
  onboardBrochure: async (formData, wsId) => {
    const portal = 'client';
    const token = authStorage.getToken(portal);
    const activeWs = wsId || authStorage.getActiveWsId(portal);
    const res = await authedFetch(`${API_BASE}/strategy/onboard-brochure`, {
      method: 'POST',
      portal,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(activeWs ? { 'x-workspace-id': activeWs } : {}),
      },
      body: formData,
    });
    return res.json().catch(() => ({ success: false, message: 'Upload failed' }));
  },
  onboardInterview: async (payload, wsId) => {
    return safeFetchJson(`${API_BASE}/strategy/onboard-interview`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(wsId ? { 'x-workspace-id': wsId } : {}) }),
      body: JSON.stringify(payload || {}),
    });
  },
  calibrateStrategy: async (payload, wsId) => {
    return safeFetchJson(`${API_BASE}/strategy/calibrate`, {
      method: 'PUT',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', ...(wsId ? { 'x-workspace-id': wsId } : {}) }),
      body: JSON.stringify(payload || {}),
    });
  },
  getWeeklyBrief: async (wsId) => {
    return safeFetchJson(`${API_BASE}/strategy/weekly-brief`, {
      headers: getAuthHeaders(wsId ? { 'x-workspace-id': wsId } : {}),
    });
  },
  submitPublicContact: async (payload) => {
    return safeFetchJson(`${API_BASE}/public/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {}),
    });
  },
  subscribeNewsletter: async (payload) => {
    return safeFetchJson(`${API_BASE}/public/newsletter`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {}),
    });
  },
  getPublicQuote: async (quoteNumber) => {
    return safeFetchJson(`${API_BASE}/public/quote/${encodeURIComponent(quoteNumber)}`);
  },
  getAdminStorageHealth: async () => {
    return safeFetchJson(`${API_BASE}/admin/storage-health`, {
      headers: getAuthHeaders({}, 'admin'),
    });
  },
  getAdminLedger: async (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return safeFetchJson(`${API_BASE}/billing/ledger${q ? `?${q}` : ''}`, {
      headers: getAuthHeaders({}, 'admin'),
    });
  },
  updateAdminUserStatus: async (userId, isActive) => {
    return safeFetchJson(`${API_BASE}/auth/admin/users/${userId}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }, 'admin'),
      body: JSON.stringify({ isActive }),
    });
  },
  superadminManageWorkspace: async (workspaceId, payload) => {
    return safeFetchJson(`${API_BASE}/workspaces/${workspaceId}/superadmin-manage`, {
      method: 'PATCH',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }, 'admin'),
      body: JSON.stringify(payload || {}),
    });
  },
  lookupPublicSupportTicket: async (reference, email) => {
    const q = new URLSearchParams({
      reference: String(reference || '').trim(),
      email: String(email || '').trim(),
    }).toString();
    return safeFetchJson(`${API_BASE}/public/support-ticket?${q}`);
  },
  saveDraftRegionalPricing: async (payload) => {
    return safeFetchJson(`${API_BASE}/admin/regional-pricing/draft`, {
      method: 'PUT',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }, 'admin'),
      body: JSON.stringify(payload || {}),
    });
  },
  publishDraftRegionalPricing: async () => {
    return safeFetchJson(`${API_BASE}/admin/regional-pricing/publish`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }, 'admin'),
    });
  },
  discardDraftRegionalPricing: async () => {
    return safeFetchJson(`${API_BASE}/admin/regional-pricing/draft`, {
      method: 'DELETE',
      headers: getAuthHeaders({}, 'admin'),
    });
  },
  getAdminInquiries: async (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return safeFetchJson(`${API_BASE}/admin/inquiries${q ? `?${q}` : ''}`, {
      headers: getAuthHeaders({}, 'admin'),
    });
  },
  updateAdminInquiry: async (inquiryId, payload) => {
    return safeFetchJson(`${API_BASE}/admin/inquiries/${encodeURIComponent(inquiryId)}`, {
      method: 'PATCH',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }, 'admin'),
      body: JSON.stringify(payload || {}),
    });
  },
  getAdminComplianceOverview: async () => {
    return safeFetchJson(`${API_BASE}/admin/compliance-overview`, {
      headers: getAuthHeaders({}, 'admin'),
    });
  },
  // --- Phase 1: Auth Lifecycle, Business Profile & Team RBAC ---
  logout: async (portal = null) => {
    return safeFetchJson(`${API_BASE}/auth/logout`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }, portal),
    });
  },
  forgotPassword: async (email) => {
    return safeFetchJson(`${API_BASE}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
  },
  resetPassword: async (token, password) => {
    return safeFetchJson(`${API_BASE}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, password }),
    });
  },
  getBusinessProfile: async (workspaceId = null) => {
    const q = workspaceId ? `?workspaceId=${encodeURIComponent(workspaceId)}` : '';
    return safeFetchJson(`${API_BASE}/business-profile${q}`, {
      headers: getAuthHeaders(workspaceId ? { 'x-workspace-id': String(workspaceId) } : {}),
    });
  },
  saveBusinessProfile: async (payload, workspaceId = null) => {
    return safeFetchJson(`${API_BASE}/business-profile`, {
      method: 'PUT',
      headers: getAuthHeaders({
        'Content-Type': 'application/json',
        ...(workspaceId ? { 'x-workspace-id': String(workspaceId) } : {}),
      }),
      body: JSON.stringify({ ...(payload || {}), ...(workspaceId ? { workspaceId } : {}) }),
    });
  },
  saveOnboardingStep: async (step, data, workspaceId = null) => {
    return safeFetchJson(`${API_BASE}/business-profile/step`, {
      method: 'PATCH',
      headers: getAuthHeaders({
        'Content-Type': 'application/json',
        ...(workspaceId ? { 'x-workspace-id': String(workspaceId) } : {}),
      }),
      body: JSON.stringify({ step, data, ...(workspaceId ? { workspaceId } : {}) }),
    });
  },
  completeBusinessOnboarding: async (payload = {}, workspaceId = null) => {
    return safeFetchJson(`${API_BASE}/business-profile/complete`, {
      method: 'POST',
      headers: getAuthHeaders({
        'Content-Type': 'application/json',
        ...(workspaceId ? { 'x-workspace-id': String(workspaceId) } : {}),
      }),
      body: JSON.stringify({ ...(payload || {}), ...(workspaceId ? { workspaceId } : {}) }),
    });
  },
  syncBusinessProfileToBrain: async (workspaceId = null) => {
    return safeFetchJson(`${API_BASE}/business-profile/sync-brain`, {
      method: 'POST',
      headers: getAuthHeaders({
        'Content-Type': 'application/json',
        ...(workspaceId ? { 'x-workspace-id': String(workspaceId) } : {}),
      }),
      body: JSON.stringify(workspaceId ? { workspaceId } : {}),
    });
  },
  switchWorkspace: async (workspaceId) => {
    return safeFetchJson(`${API_BASE}/workspaces/${encodeURIComponent(workspaceId)}/switch`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    });
  },
  getWorkspaceMembers: async (workspaceId) => {
    return safeFetchJson(`${API_BASE}/workspaces/${encodeURIComponent(workspaceId)}/members`, {
      headers: getAuthHeaders({ 'x-workspace-id': String(workspaceId) }),
    });
  },
  inviteWorkspaceMember: async (workspaceId, payload) => {
    return safeFetchJson(`${API_BASE}/workspaces/${encodeURIComponent(workspaceId)}/invitations`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', 'x-workspace-id': String(workspaceId) }),
      body: JSON.stringify(payload || {}),
    });
  },
  getWorkspaceInvitations: async (workspaceId) => {
    return safeFetchJson(`${API_BASE}/workspaces/${encodeURIComponent(workspaceId)}/invitations`, {
      headers: getAuthHeaders({ 'x-workspace-id': String(workspaceId) }),
    });
  },
  revokeWorkspaceInvitation: async (workspaceId, inviteId) => {
    return safeFetchJson(`${API_BASE}/workspaces/${encodeURIComponent(workspaceId)}/invitations/${encodeURIComponent(inviteId)}`, {
      method: 'DELETE',
      headers: getAuthHeaders({ 'x-workspace-id': String(workspaceId) }),
    });
  },
  previewWorkspaceInvitation: async (token) => {
    return safeFetchJson(`${API_BASE}/workspaces/invitations/preview?token=${encodeURIComponent(token)}`);
  },
  acceptWorkspaceInvitation: async (payload) => {
    return safeFetchJson(`${API_BASE}/workspaces/invitations/accept`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {}),
    });
  },
  updateMemberRole: async (workspaceId, memberId, role) => {
    return safeFetchJson(`${API_BASE}/workspaces/${encodeURIComponent(workspaceId)}/members/${encodeURIComponent(memberId)}/role`, {
      method: 'PATCH',
      headers: getAuthHeaders({ 'Content-Type': 'application/json', 'x-workspace-id': String(workspaceId) }),
      body: JSON.stringify({ role }),
    });
  },
  removeWorkspaceMember: async (workspaceId, memberId) => {
    return safeFetchJson(`${API_BASE}/workspaces/${encodeURIComponent(workspaceId)}/members/${encodeURIComponent(memberId)}`, {
      method: 'DELETE',
      headers: getAuthHeaders({ 'x-workspace-id': String(workspaceId) }),
    });
  },
  // --- Phase 2: Super Admin Operations, Governance & Monitoring ---
  getPublicFeatureFlags: async () => {
    return safeFetchJson(`${API_BASE}/public/feature-flags`);
  },
  getAdminUsers: async (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return safeFetchJson(`${API_BASE}/admin/users${q ? `?${q}` : ''}`, {
      headers: getAuthHeaders({}, 'admin'),
    });
  },
  createAdminUser: async (payload) => {
    return safeFetchJson(`${API_BASE}/admin/users`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }, 'admin'),
      body: JSON.stringify(payload || {}),
    });
  },
  updateAdminUserStatus: async (userId, isActive, reason = '') => {
    return safeFetchJson(`${API_BASE}/admin/users/${encodeURIComponent(userId)}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }, 'admin'),
      body: JSON.stringify({ isActive, reason }),
    });
  },
  updateAdminUserRole: async (userId, role) => {
    return safeFetchJson(`${API_BASE}/admin/users/${encodeURIComponent(userId)}/role`, {
      method: 'PATCH',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }, 'admin'),
      body: JSON.stringify({ role }),
    });
  },
  getAdminClients: async () => {
    return safeFetchJson(`${API_BASE}/admin/clients`, {
      headers: getAuthHeaders({}, 'admin'),
    });
  },
  getAdminWorkspaces: async (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return safeFetchJson(`${API_BASE}/admin/workspaces${q ? `?${q}` : ''}`, {
      headers: getAuthHeaders({}, 'admin'),
    });
  },
  updateAdminWorkspaceStatus: async (workspaceId, status, reason = '') => {
    return safeFetchJson(`${API_BASE}/admin/workspaces/${encodeURIComponent(workspaceId)}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }, 'admin'),
      body: JSON.stringify({ status, reason }),
    });
  },
  getAdminSubscriptions: async () => {
    return safeFetchJson(`${API_BASE}/admin/subscriptions`, {
      headers: getAuthHeaders({}, 'admin'),
    });
  },
  getAdminUsage: async (days = 30) => {
    return safeFetchJson(`${API_BASE}/admin/usage?days=${encodeURIComponent(days)}`, {
      headers: getAuthHeaders({}, 'admin'),
    });
  },
  getAdminFeatureFlags: async () => {
    return safeFetchJson(`${API_BASE}/admin/feature-flags`, {
      headers: getAuthHeaders({}, 'admin'),
    });
  },
  updateAdminFeatureFlags: async (featureFlags) => {
    return safeFetchJson(`${API_BASE}/admin/feature-flags`, {
      method: 'PUT',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }, 'admin'),
      body: JSON.stringify({ featureFlags }),
    });
  },
  getAdminHealth: async () => {
    return safeFetchJson(`${API_BASE}/admin/health`, {
      headers: getAuthHeaders({}, 'admin'),
    });
  },
  getAdminFailedJobs: async () => {
    return safeFetchJson(`${API_BASE}/admin/failed-jobs`, {
      headers: getAuthHeaders({}, 'admin'),
    });
  },
  retryAdminFailedJob: async (source, id) => {
    return safeFetchJson(`${API_BASE}/admin/failed-jobs/${encodeURIComponent(source)}/${encodeURIComponent(id)}/retry`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }, 'admin'),
    });
  },
  getAdminWebhooks: async (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return safeFetchJson(`${API_BASE}/admin/webhooks${q ? `?${q}` : ''}`, {
      headers: getAuthHeaders({}, 'admin'),
    });
  },
  getAdminBillingExceptions: async () => {
    return safeFetchJson(`${API_BASE}/admin/billing-exceptions`, {
      headers: getAuthHeaders({}, 'admin'),
    });
  },
  reconcileAdminBillingException: async (eventId, note = '') => {
    return safeFetchJson(`${API_BASE}/admin/billing-exceptions/${encodeURIComponent(eventId)}/reconcile`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }, 'admin'),
      body: JSON.stringify({ note }),
    });
  },
  getAdminAuditLogs: async (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return safeFetchJson(`${API_BASE}/admin/audit-logs${q ? `?${q}` : ''}`, {
      headers: getAuthHeaders({}, 'admin'),
    });
  },
  getAdminAlerts: async (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return safeFetchJson(`${API_BASE}/admin/alerts${q ? `?${q}` : ''}`, {
      headers: getAuthHeaders({}, 'admin'),
    });
  },
  createAdminAlert: async (payload) => {
    return safeFetchJson(`${API_BASE}/admin/alerts`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }, 'admin'),
      body: JSON.stringify(payload || {}),
    });
  },
  updateAdminAlertStatus: async (id, status, resolutionNote = '') => {
    return safeFetchJson(`${API_BASE}/admin/alerts/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }, 'admin'),
      body: JSON.stringify({ status, resolutionNote }),
    });
  },
  // --- Phase 3: Subscriptions, Pricing, Invoices, Discounts, Commissions & Refunds ---
  getMonetizationPlans: async (country = 'IN') => {
    return safeFetchJson(`${API_BASE}/monetization/plans?country=${encodeURIComponent(country)}`);
  },
  validateCoupon: async (code, planCode, billingCycle = 'MONTHLY') => {
    const q = new URLSearchParams({ code, planCode, billingCycle }).toString();
    return safeFetchJson(`${API_BASE}/monetization/coupons/validate?${q}`, {
      headers: getAuthHeaders({}),
    });
  },
  getMySubscription: async () => {
    return safeFetchJson(`${API_BASE}/monetization/subscription`, {
      headers: getAuthHeaders({}),
    });
  },
  startSubscriptionTrial: async (planCode, trialDays = 14) => {
    return safeFetchJson(`${API_BASE}/monetization/subscription/trial`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ planCode, trialDays }),
    });
  },
  checkoutSubscription: async (payload) => {
    return safeFetchJson(`${API_BASE}/monetization/subscription/checkout`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload || {}),
    });
  },
  changeSubscriptionPlan: async (payload) => {
    return safeFetchJson(`${API_BASE}/monetization/subscription/change-plan`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload || {}),
    });
  },
  renewSubscription: async () => {
    return safeFetchJson(`${API_BASE}/monetization/subscription/renew`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    });
  },
  cancelSubscription: async (immediate = false, reason = '') => {
    return safeFetchJson(`${API_BASE}/monetization/subscription/cancel`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ immediate, reason }),
    });
  },
  getMyInvoices: async () => {
    return safeFetchJson(`${API_BASE}/monetization/invoices`, {
      headers: getAuthHeaders({}),
    });
  },
  getMyTransactions: async () => {
    return safeFetchJson(`${API_BASE}/monetization/transactions`, {
      headers: getAuthHeaders({}),
    });
  },
  getAdminDiscounts: async () => {
    return safeFetchJson(`${API_BASE}/monetization/admin/discounts`, {
      headers: getAuthHeaders({}, 'admin'),
    });
  },
  createAdminDiscount: async (payload) => {
    return safeFetchJson(`${API_BASE}/monetization/admin/discounts`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }, 'admin'),
      body: JSON.stringify(payload || {}),
    });
  },
  getAdminCommissions: async () => {
    return safeFetchJson(`${API_BASE}/monetization/admin/commissions`, {
      headers: getAuthHeaders({}, 'admin'),
    });
  },
  createAdminCommission: async (payload) => {
    return safeFetchJson(`${API_BASE}/monetization/admin/commissions`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }, 'admin'),
      body: JSON.stringify(payload || {}),
    });
  },
  getAdminMonetizationTransactions: async () => {
    return safeFetchJson(`${API_BASE}/monetization/admin/transactions`, {
      headers: getAuthHeaders({}, 'admin'),
    });
  },
  getAdminFailedPayments: async () => {
    return safeFetchJson(`${API_BASE}/monetization/admin/failed-payments`, {
      headers: getAuthHeaders({}, 'admin'),
    });
  },
  refundAdminOrder: async (orderId, payload) => {
    return safeFetchJson(`${API_BASE}/monetization/admin/orders/${encodeURIComponent(orderId)}/refund`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }, 'admin'),
      body: JSON.stringify(payload || {}),
    });
  },
  // --- Phase 4: Organic Social Media Manager ---
  getSocialAccounts: async () => {
    return safeFetchJson(`${API_BASE}/social/accounts`, {
      headers: getAuthHeaders({}),
    });
  },
  getSocialAccountsHealth: async () => {
    return safeFetchJson(`${API_BASE}/social/accounts/health`, {
      headers: getAuthHeaders({}),
    });
  },
  connectSocialAccount: async (platform, payload) => {
    return safeFetchJson(`${API_BASE}/social/accounts/${encodeURIComponent(platform)}/connect`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload || {}),
    });
  },
  disconnectSocialAccount: async (platform) => {
    return safeFetchJson(`${API_BASE}/social/accounts/${encodeURIComponent(platform)}/disconnect`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    });
  },
  getSocialCalendar: async (view = 'month', date = '') => {
    const q = new URLSearchParams({ view, ...(date ? { date } : {}) }).toString();
    return safeFetchJson(`${API_BASE}/social/calendar?${q}`, {
      headers: getAuthHeaders({}),
    });
  },
  submitSocialPostReview: async (postId, note = '') => {
    return safeFetchJson(`${API_BASE}/social/posts/${encodeURIComponent(postId)}/submit-review`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ note }),
    });
  },
  requestSocialPostChanges: async (postId, note = '') => {
    return safeFetchJson(`${API_BASE}/social/posts/${encodeURIComponent(postId)}/request-changes`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ note }),
    });
  },
  approveSocialPost: async (postId, payload = {}) => {
    return safeFetchJson(`${API_BASE}/social/posts/${encodeURIComponent(postId)}/approve`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
  },
  retrySocialPost: async (postId) => {
    return safeFetchJson(`${API_BASE}/social/posts/${encodeURIComponent(postId)}/retry`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    });
  },
  generateSocialVariations: async (postId) => {
    return safeFetchJson(`${API_BASE}/social/posts/${encodeURIComponent(postId)}/variations`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    });
  },
  getSocialAnalytics: async () => {
    return safeFetchJson(`${API_BASE}/social/analytics`, {
      headers: getAuthHeaders({}),
    });
  },
  // --- Phase 5: Paid Ads Optimizer & Authorization Governance ---
  getPaidAdAccounts: async () => {
    return safeFetchJson(`${API_BASE}/paid-ads/accounts`, { headers: getAuthHeaders({}) });
  },
  connectPaidAdAccount: async (payload) => {
    return safeFetchJson(`${API_BASE}/paid-ads/accounts/connect`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload || {}),
    });
  },
  disconnectPaidAdAccount: async (id) => {
    return safeFetchJson(`${API_BASE}/paid-ads/accounts/${encodeURIComponent(id)}/disconnect`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    });
  },
  getPaidAdCampaigns: async () => {
    return safeFetchJson(`${API_BASE}/paid-ads/campaigns`, { headers: getAuthHeaders({}) });
  },
  createPaidAdCampaign: async (payload) => {
    return safeFetchJson(`${API_BASE}/paid-ads/campaigns`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload || {}),
    });
  },
  approvePaidAdBudget: async (id, approvedBudget, reason = '') => {
    return safeFetchJson(`${API_BASE}/paid-ads/campaigns/${encodeURIComponent(id)}/approve-budget`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ approvedBudget, clientAuthorized: true, reason }),
    });
  },
  authorizePaidAdLaunch: async (id, executionMode = 'SANDBOX_TEST') => {
    return safeFetchJson(`${API_BASE}/paid-ads/campaigns/${encodeURIComponent(id)}/authorize-launch`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ clientAuthorized: true, executionMode }),
    });
  },
  pausePaidAdCampaign: async (id) => {
    return safeFetchJson(`${API_BASE}/paid-ads/campaigns/${encodeURIComponent(id)}/pause`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    });
  },
  resumePaidAdCampaign: async (id) => {
    return safeFetchJson(`${API_BASE}/paid-ads/campaigns/${encodeURIComponent(id)}/resume`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    });
  },
  getPaidAdMonitoring: async () => {
    return safeFetchJson(`${API_BASE}/paid-ads/monitoring`, { headers: getAuthHeaders({}) });
  },
  getPaidAdRecommendations: async () => {
    return safeFetchJson(`${API_BASE}/paid-ads/recommendations`, { headers: getAuthHeaders({}) });
  },
  generatePaidAdRecommendations: async () => {
    return safeFetchJson(`${API_BASE}/paid-ads/recommendations/generate`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    });
  },
  executePaidAdRecommendation: async (id) => {
    return safeFetchJson(`${API_BASE}/paid-ads/recommendations/${encodeURIComponent(id)}/approve-execute`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ authorized: true }),
    });
  },
  rejectPaidAdRecommendation: async (id) => {
    return safeFetchJson(`${API_BASE}/paid-ads/recommendations/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    });
  },
  // --- Phase 6: CRM & Lead Management ---
  getCrmLeads: async (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return safeFetchJson(`${API_BASE}/crm/leads${q ? `?${q}` : ''}`, { headers: getAuthHeaders({}) });
  },
  createCrmLead: async (payload) => {
    return safeFetchJson(`${API_BASE}/crm/leads`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload || {}),
    });
  },
  assignCrmLead: async (id, userId) => {
    return safeFetchJson(`${API_BASE}/crm/leads/${encodeURIComponent(id)}/assign`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ userId }),
    });
  },
  qualifyCrmLead: async (id, payload) => {
    return safeFetchJson(`${API_BASE}/crm/leads/${encodeURIComponent(id)}/qualify`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload || {}),
    });
  },
  addCrmLeadNote: async (id, note) => {
    return safeFetchJson(`${API_BASE}/crm/leads/${encodeURIComponent(id)}/notes`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ note }),
    });
  },
  scheduleCrmFollowUp: async (id, payload) => {
    return safeFetchJson(`${API_BASE}/crm/leads/${encodeURIComponent(id)}/follow-up`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload || {}),
    });
  },
  convertCrmLead: async (id, payload) => {
    return safeFetchJson(`${API_BASE}/crm/leads/${encodeURIComponent(id)}/convert`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload || {}),
    });
  },
  runCrmEscalations: async () => {
    return safeFetchJson(`${API_BASE}/crm/automations/run-escalations`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    });
  },
  getCrmAnalytics: async () => {
    return safeFetchJson(`${API_BASE}/crm/analytics`, { headers: getAuthHeaders({}) });
  },
  // --- Phase 7: Sales Pipeline & Customer Management ---
  getPipelineStages: async () => {
    return safeFetchJson(`${API_BASE}/pipeline/stages`, { headers: getAuthHeaders({}) });
  },
  updatePipelineStages: async (payload) => {
    return safeFetchJson(`${API_BASE}/pipeline/stages`, {
      method: 'PUT',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload || {}),
    });
  },
  convertLeadToOpportunity: async (leadId, payload = {}) => {
    return safeFetchJson(`${API_BASE}/pipeline/leads/${encodeURIComponent(leadId)}/convert-to-opportunity`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
  },
  getPipelineDeals: async () => {
    return safeFetchJson(`${API_BASE}/pipeline/deals`, { headers: getAuthHeaders({}) });
  },
  createPipelineDeal: async (payload) => {
    return safeFetchJson(`${API_BASE}/pipeline/deals`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload || {}),
    });
  },
  moveDealStage: async (dealId, payload) => {
    return safeFetchJson(`${API_BASE}/pipeline/deals/${encodeURIComponent(dealId)}/stage`, {
      method: 'PATCH',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload || {}),
    });
  },
  addDealNegotiation: async (dealId, payload) => {
    return safeFetchJson(`${API_BASE}/pipeline/deals/${encodeURIComponent(dealId)}/negotiations`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload || {}),
    });
  },
  getPipelineCustomers: async () => {
    return safeFetchJson(`${API_BASE}/pipeline/customers`, { headers: getAuthHeaders({}) });
  },
  getPipelineConversionReport: async () => {
    return safeFetchJson(`${API_BASE}/pipeline/reports/conversion`, { headers: getAuthHeaders({}) });
  },
  // --- Phase 8: Voice & Appointment Operations ---
  getVoiceOpsCalls: async () => {
    return safeFetchJson(`${API_BASE}/voice-ops/calls`, { headers: getAuthHeaders({}) });
  },
  initiateVoiceOpsCall: async (payload) => {
    return safeFetchJson(`${API_BASE}/voice-ops/calls/initiate`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload || {}),
    });
  },
  recordVoiceOpsOutcome: async (callId, payload) => {
    return safeFetchJson(`${API_BASE}/voice-ops/calls/${encodeURIComponent(callId)}/outcome`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload || {}),
    });
  },
  escalateVoiceOpsCall: async (callId, reason = '') => {
    return safeFetchJson(`${API_BASE}/voice-ops/calls/${encodeURIComponent(callId)}/escalate`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ reason }),
    });
  },
  getVoiceOpsAppointments: async () => {
    return safeFetchJson(`${API_BASE}/voice-ops/appointments`, { headers: getAuthHeaders({}) });
  },
  bookVoiceOpsAppointment: async (payload) => {
    return safeFetchJson(`${API_BASE}/voice-ops/appointments/book`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload || {}),
    });
  },
  rescheduleVoiceOpsAppointment: async (id, payload) => {
    return safeFetchJson(`${API_BASE}/voice-ops/appointments/${encodeURIComponent(id)}/reschedule`, {
      method: 'PATCH',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload || {}),
    });
  },
  cancelVoiceOpsAppointment: async (id, reason = '') => {
    return safeFetchJson(`${API_BASE}/voice-ops/appointments/${encodeURIComponent(id)}/cancel`, {
      method: 'PATCH',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ reason }),
    });
  },
  dispatchVoiceOpsReminders: async () => {
    return safeFetchJson(`${API_BASE}/voice-ops/appointments/reminders/dispatch`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    });
  },
  // --- Phase 9: Unified Business Analytics ---
  getAnalyticsOverview: async (days = 30) => {
    const q = days ? `?days=${encodeURIComponent(days)}` : '';
    return safeFetchJson(`${API_BASE}/analytics/overview${q}`, { headers: getAuthHeaders({}) });
  },
  getAnalyticsSanjayaContext: async (days = 30) => {
    const q = days ? `?days=${encodeURIComponent(days)}` : '';
    return safeFetchJson(`${API_BASE}/analytics/sanjaya-context${q}`, { headers: getAuthHeaders({}) });
  },
};

export const getAdminMediaConfig = () => api.getAdminMediaConfig();
export const updateAdminMediaConfig = (payload) => api.updateAdminMediaConfig(payload);
export const testAdminMediaProvider = (provider, model) => api.testAdminMediaProvider(provider, model);
export const getVisualBrandKit = (workspaceId) => api.getVisualBrandKit(workspaceId);
export const updateVisualBrandKit = (workspaceId, payload) => api.updateVisualBrandKit(workspaceId, payload);
export const generateVisualImage = (payload) => api.generateVisualImage(payload);
export const generateVisualVideo = (payload) => api.generateVisualVideo(payload);
export const generateVoiceover = (payload) => api.generateVoiceover(payload);
export const getCanvaTemplates = (workspaceId) => api.getCanvaTemplates(workspaceId);
export const autofillCanvaTemplate = (payload) => api.autofillCanvaTemplate(payload);
export const getWorkspaceAssets = (params) => api.getWorkspaceAssets(params);
export const listWorkspaceAssets = (workspaceId, params = {}) => api.getWorkspaceAssets({ workspaceId, ...params });
export const uploadWorkspaceAsset = async (workspaceId, formData) => {
  const portal = authStorage.getPortalFromPath();
  const token = authStorage.getToken(portal);
  const res = await authedFetch(`${API_BASE}/assets/upload`, {
    method: 'POST',
    portal,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
    },
    body: formData,
  });
  return res.json().catch(() => ({ success: false, message: 'Upload failed' }));
};
export const generateVisualMedia = (payload = {}) => {
  if (payload.taskType === 'VIDEO') {
    return api.generateVisualVideo(payload);
  }
  return api.generateVisualImage(payload);
};
export const generateSeoAuditMedia = (auditId, payload) => api.generateSeoAuditMedia(auditId, payload);

export const getPlaybookConfig = (wsId) => api.getPlaybookConfig(wsId);
export const updatePlaybookConfig = (config, wsId) => api.updatePlaybookConfig(config, wsId);
export const getPlaybookLogs = (params) => api.getPlaybookLogs(params);
export const approvePlaybookLog = (logId, wsId) => api.approvePlaybookLog(logId, wsId);
export const triggerSpeedToLead = (leadId, wsId) => api.triggerSpeedToLead(leadId, wsId);
export const triggerMissedCall = (payload, wsId) => api.triggerMissedCall(payload, wsId);
export const runDuePlaybookSweeps = (wsId) => api.runDuePlaybookSweeps(wsId);
export const getQuotes = (params) => api.getQuotes(params);
export const createQuote = (payload, wsId) => api.createQuote(payload, wsId);
export const sendQuote = (quoteId, wsId) => api.sendQuote(quoteId, wsId);
export const markQuotePaid = (quoteId, payload, wsId) => api.markQuotePaid(quoteId, payload, wsId);
export const getVerifiedReviews = (wsId) => api.getVerifiedReviews(wsId);
export const recordVerifiedReview = (payload, wsId) => api.recordVerifiedReview(payload, wsId);
export const sendReceptionistTurn = (payload, wsId) => api.sendReceptionistTurn(payload, wsId);

export const sendSanjayaCommand = (commandText, workspaceId, sessionId = null, customParams = {}, uiContext = null) =>
  api.sendSanjayaCommand(commandText, workspaceId, sessionId, customParams, uiContext);

export const authorizeSanjayaAction = (actionId, idempotencyKey = null, workspaceId = null) =>
  api.authorizeSanjayaAction(actionId, idempotencyKey, workspaceId);

export const getInstantDiagnosis = (url) => api.getInstantDiagnosis(url);
export const getCrawlerVault = () => api.getCrawlerVault();
export const updateCrawlerVault = (payload) => api.updateCrawlerVault(payload);
export const testCrawlerProvider = (provider) => api.testCrawlerProvider(provider);
export const getRegionalPricing = () => api.getRegionalPricing();
export const updateRegionalPricing = (payload) => api.updateRegionalPricing(payload);
export const onboardBrochure = (formData, wsId) => api.onboardBrochure(formData, wsId);
export const onboardInterview = (payload, wsId) => api.onboardInterview(payload, wsId);
export const calibrateStrategy = (payload, wsId) => api.calibrateStrategy(payload, wsId);
export const getWeeklyBrief = (wsId) => api.getWeeklyBrief(wsId);

