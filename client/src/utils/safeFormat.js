/**
 * Safe formatting & regional currency utilities for VYUHOX.
 * Eliminates raw NaN, undefined, null, Invalid Date, [object Object],
 * and hardcoded fallback conversion rates across all UI views.
 */

export const safeNumber = (value, fallback = 0) => {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
};

export const safeText = (value, fallback = '—') => {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'object') {
    const candidate = value.label ?? value.name ?? value.title ?? value.text ?? value.message;
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
    return fallback;
  }
  const str = String(value).trim();
  if (!str || str === 'undefined' || str === 'null' || str === 'NaN' || str === '[object Object]') {
    return fallback;
  }
  return str;
};

export const safeDate = (value, fallback = '—', localeOptions = { month: 'short', day: 'numeric', year: 'numeric' }) => {
  if (!value) return fallback;
  const d = value instanceof Date ? value : new Date(value);
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) return fallback;
  try {
    return d.toLocaleDateString(undefined, localeOptions);
  } catch {
    return fallback;
  }
};

export const safeDateTime = (value, fallback = '—') => {
  if (!value) return fallback;
  const d = value instanceof Date ? value : new Date(value);
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) return fallback;
  try {
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return fallback;
  }
};

export const resolveWorkspaceBilling = (workspace, preferredCurrency = null) => {
  const explicitIN =
    workspace?.billingRegion === 'IN' ||
    workspace?.currency === 'INR' ||
    (!workspace && preferredCurrency === 'INR');
  const region = explicitIN ? 'IN' : 'GLOBAL';
  return {
    region,
    isINR: region === 'IN',
    currency: region === 'IN' ? 'INR' : 'USD',
    symbol: region === 'IN' ? '₹' : '$',
    gateway: region === 'IN' ? 'Razorpay' : 'Stripe',
    taxNote: region === 'IN' ? '+ 18% GST' : '',
  };
};

export const formatWalletCurrency = (amountUSD, { isINR = false, exchangeRate = null } = {}) => {
  const numUSD = safeNumber(amountUSD, 0);
  if (isINR) {
    if (typeof exchangeRate === 'number' && Number.isFinite(exchangeRate) && exchangeRate > 0) {
      return `₹${(numUSD * exchangeRate).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    }
    // Never invent hardcoded FX multipliers when exchangeRate has not loaded yet
    return `$${numUSD.toFixed(2)}`;
  }
  return `$${numUSD.toFixed(2)}`;
};

export const notifyToast = (message, type = 'info') => {
  const cleanMessage = safeText(message, '');
  if (!cleanMessage) return;
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent('vyuhox:toast', { detail: { message: cleanMessage, type } }));
  }
};
