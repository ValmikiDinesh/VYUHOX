import { PlatformConfig } from '../../models/PlatformConfig.js';

const DEFAULT_USD_TO_INR_RATE = 83.5;
const CACHE_TTL_MS = 60 * 1000; // 1 minute in-memory cache

export class CurrencyExchangeService {
  static #cachedRateInfo = null;
  static #cacheTimestamp = 0;
  static #testRate = null;

  /**
   * Sets a test-only exchange rate override for deterministic test isolation.
   * Only allowed in test environment.
   */
  static setTestRate(rate) {
    if (process.env.NODE_ENV !== 'test') {
      throw new Error('Test rate override only permitted in test environment');
    }
    const num = Number(rate);
    if (isNaN(num) || num < 1 || num > 250) {
      throw new Error('Test rate must be a valid number between 1 and 250');
    }
    this.#testRate = num;
  }

  /**
   * Clears any active test rate override.
   */
  static clearTestRate() {
    this.#testRate = null;
  }

  /**
   * Invalidates the in-memory rate cache.
   */
  static invalidateCache() {
    this.#cachedRateInfo = null;
    this.#cacheTimestamp = 0;
  }

  /**
   * Returns complete exchange rate metadata from PlatformConfig or cache.
   * @returns {Promise<{ usdToInr: number, source: string, updatedAt: Date, updatedBy: string }>}
   */
  static async getExchangeRateInfo() {
    if (this.#testRate !== null) {
      return {
        usdToInr: this.#testRate,
        source: 'TEST_OVERRIDE',
        updatedAt: new Date(),
        updatedBy: 'TEST_RUNNER',
      };
    }

    const now = Date.now();
    if (this.#cachedRateInfo && now - this.#cacheTimestamp < CACHE_TTL_MS) {
      return { ...this.#cachedRateInfo };
    }

    try {
      let config = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' }).lean();
      if (!config || !config.exchangeRates?.usdToInr) {
        // Fallback default
        this.#cachedRateInfo = {
          usdToInr: DEFAULT_USD_TO_INR_RATE,
          source: 'DEFAULT_FALLBACK',
          updatedAt: new Date(),
          updatedBy: 'SYSTEM',
        };
      } else {
        this.#cachedRateInfo = {
          usdToInr: Number(config.exchangeRates.usdToInr) || DEFAULT_USD_TO_INR_RATE,
          source: config.exchangeRates.source || 'MANUAL_CONFIG',
          updatedAt: config.exchangeRates.updatedAt || new Date(),
          updatedBy: config.exchangeRates.updatedBy || 'SUPER_ADMIN',
        };
      }
      this.#cacheTimestamp = now;
      return { ...this.#cachedRateInfo };
    } catch (err) {
      console.warn('[CurrencyExchangeService] Failed to load rate from DB, using fallback:', err.message);
      return {
        usdToInr: DEFAULT_USD_TO_INR_RATE,
        source: 'ERROR_FALLBACK',
        updatedAt: new Date(),
        updatedBy: 'SYSTEM',
      };
    }
  }

  /**
   * Retrieves the current effective USD to INR exchange rate.
   * @returns {Promise<number>}
   */
  static async getUsdToInrRate() {
    const info = await this.getExchangeRateInfo();
    return info.usdToInr;
  }

  /**
   * Updates the global USD to INR exchange rate in PlatformConfig.
   * Validates rate bounds (1.0 to 250.0).
   * @param {number} rate
   * @param {object} options
   * @returns {Promise<{ success: boolean, exchangeRates: object }>}
   */
  static async setUsdToInrRate(rate, { source = 'MANUAL_CONFIG', updatedBy = 'SUPER_ADMIN' } = {}) {
    const numRate = Number(rate);
    if (isNaN(numRate) || numRate < 1 || numRate > 250) {
      throw new Error(`Invalid USD to INR exchange rate: ${rate}. Must be between 1.0 and 250.0.`);
    }

    const normalizedRate = Math.round(numRate * 100) / 100;
    const now = new Date();

    const updatedConfig = await PlatformConfig.findOneAndUpdate(
      { configKey: 'GLOBAL_CONFIG' },
      {
        $set: {
          'exchangeRates.usdToInr': normalizedRate,
          'exchangeRates.source': source,
          'exchangeRates.updatedAt': now,
          'exchangeRates.updatedBy': updatedBy,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    // Invalidate local in-memory cache
    this.#cachedRateInfo = {
      usdToInr: normalizedRate,
      source,
      updatedAt: now,
      updatedBy,
    };
    this.#cacheTimestamp = Date.now();

    return {
      success: true,
      exchangeRates: updatedConfig.exchangeRates || this.#cachedRateInfo,
    };
  }

  /**
   * Converts USD amount to INR using the current live exchange rate.
   * @param {number} amountUSD
   * @returns {Promise<number>} Converted amount in INR rounded to 2 decimal places.
   */
  static async convertUsdToInr(amountUSD) {
    const rate = await this.getUsdToInrRate();
    const usd = Number(amountUSD) || 0;
    return Math.round(usd * rate * 100) / 100;
  }

  /**
   * Converts INR amount to USD using the current live exchange rate.
   * @param {number} amountINR
   * @returns {Promise<number>} Converted amount in USD rounded to 2 decimal places.
   */
  static async convertInrToUsd(amountINR) {
    const rate = await this.getUsdToInrRate();
    const inr = Number(amountINR) || 0;
    if (rate <= 0) return 0;
    return Math.round((inr / rate) * 100) / 100;
  }
}
