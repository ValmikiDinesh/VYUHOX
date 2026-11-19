/**
 * sanjayaSpeechUtils.js
 * Speech transcript phonetic normalizations, Unicode-safe comparisons,
 * multilingual script detection, fuzzy TTS echo detection, and command deduplication.
 */

/**
 * Normalizes phonetic misrecognitions of "VYUHOX", "Sanjaya" (including Sonia, Sonya, Sanju),
 * duplicate consecutive words, and speech fillers.
 */
export function normalizeSanjayaTranscript(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let text = raw.trim();

  // Normalize phonetic misrecognitions of "VYUHOX"
  text = text.replace(
    /\b(?:we\s*hopes|we\s*hop|we\s*ho|v-hoaks|v\s*hoaks|view\s*hox|vu\s*hox|view\s*ox|v\s*u\s*hox|ve\s*hox|vyou\s*hox|vyu\s*hox|vyuh\s*ox|v\s*box)\b/gi,
    'VYUHOX'
  );

  // Normalize phonetic misrecognitions of "Sanjaya" (including Sonia, Sonya, Sanju, Sanja, Sanjeya, Sandhya)
  text = text.replace(
    /\b(?:sandhya|sandya|sanjya|cynthia|sandia|cyn|san\s*jaya|sanjay|sonjaya|sunjaya|sonia|sonya|sanju|sanja|sanjeya)\b/gi,
    'Sanjaya'
  );

  // Clean duplicate consecutive words common in live STT streaming (Unicode-aware)
  text = text.replace(/(?:^|\s)([\p{L}\p{M}\p{N}]+)\s+\1(?:\s|$)/giu, ' $1 ');

  // Remove leading speech fillers
  text = text.replace(/^(?:uh+|um+|ah+|er+)\s+/i, '');

  return text.trim();
}

/**
 * Unicode-safe normalization for comparisons, echo detection, and duplicate checks.
 * Preserves Indic scripts (Telugu, Hindi, Tamil, Kannada, Malayalam, Marathi) and other alphabets.
 */
export function normalizeForComparison(text) {
  if (!text || typeof text !== 'string') return '';
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Detects the speech script/locale from text for TTS voice selection.
 * Returns BCP-47 language tag: 'te-IN' (Telugu), 'hi-IN' (Hindi/Devanagari),
 * 'ta-IN' (Tamil), 'kn-IN' (Kannada), 'ml-IN' (Malayalam), 'ar-SA' (Arabic), or 'en-IN' (default).
 */
export function detectSpeechLocale(text) {
  if (!text || typeof text !== 'string') return 'en-IN';

  // Telugu: \u0C00-\u0C7F
  if (/[\u0C00-\u0C7F]/.test(text)) return 'te-IN';
  // Devanagari (Hindi, Marathi): \u0900-\u097F
  if (/[\u0900-\u097F]/.test(text)) return 'hi-IN';
  // Tamil: \u0B80-\u0BFF
  if (/[\u0B80-\u0BFF]/.test(text)) return 'ta-IN';
  // Kannada: \u0C80-\u0CFF
  if (/[\u0C80-\u0CFF]/.test(text)) return 'kn-IN';
  // Malayalam: \u0D00-\u0D7F
  if (/[\u0D00-\u0D7F]/.test(text)) return 'ml-IN';
  // Arabic: \u0600-\u06FF
  if (/[\u0600-\u06FF]/.test(text)) return 'ar-SA';

  return 'en-IN';
}

/**
 * Detects whether captured speech is an echo of Sanjaya's own TTS output.
 * Checks substring containment AND fuzzy token overlap using Unicode-safe tokenization.
 */
export function isLikelyTtsEcho(transcript, lastSpokenText) {
  if (!transcript || typeof transcript !== 'string') return false;
  if (!lastSpokenText || typeof lastSpokenText !== 'string') return false;

  const cleanTranscript = normalizeForComparison(transcript);
  const cleanSpoken = normalizeForComparison(lastSpokenText);

  if (!cleanTranscript || !cleanSpoken) return false;

  // 1. Direct substring match
  if (cleanTranscript.length >= 4) {
    if (cleanSpoken.includes(cleanTranscript) || (cleanSpoken.length >= 10 && cleanTranscript.includes(cleanSpoken))) {
      return true;
    }
  }

  // 2. Fuzzy token overlap using Unicode tokens (length >= 2)
  const tokenize = (str) => {
    return str
      .split(/\s+/)
      .map((w) => w.trim())
      .filter((w) => w.length >= 2);
  };

  const transcriptWords = tokenize(cleanTranscript);
  const spokenWords = new Set(tokenize(cleanSpoken));

  if (transcriptWords.length === 0 || spokenWords.size === 0) {
    return false;
  }

  let matchCount = 0;
  for (const word of transcriptWords) {
    if (spokenWords.has(word)) {
      matchCount++;
    }
  }

  const matchRatio = matchCount / transcriptWords.length;
  // If 50% or more of significant words in the captured transcript match the spoken text
  return matchRatio >= 0.5;
}

/**
 * Throttles duplicate command firing within a cooldown window (default 4000ms).
 * Uses Unicode-safe normalized comparison so non-Latin commands are correctly throttled.
 */
export function isDuplicateCommand(newText, lastDispatched, cooldownMs = 4000) {
  if (!newText || typeof newText !== 'string') return true;
  if (!lastDispatched || !lastDispatched.text) return false;

  const now = Date.now();
  const timeSinceLast = now - (lastDispatched.ts || 0);

  if (timeSinceLast < cooldownMs) {
    const normNew = normalizeForComparison(newText);
    const normLast = normalizeForComparison(lastDispatched.text);
    if (normNew && normLast && normNew === normLast) {
      return true;
    }
  }

  return false;
}

export default {
  normalizeSanjayaTranscript,
  normalizeForComparison,
  detectSpeechLocale,
  isLikelyTtsEcho,
  isDuplicateCommand,
};
