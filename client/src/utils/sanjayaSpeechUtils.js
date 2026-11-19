/**
 * sanjayaSpeechUtils.js
 * Speech transcript phonetic normalizations, fuzzy TTS echo detection, and command deduplication.
 */

export function normalizeSanjayaTranscript(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let text = raw.trim();

  // Normalize phonetic misrecognitions of "VYUHOX"
  text = text.replace(/\b(?:we\s*hopes|we\s*hop|view\s*hox|vu\s*hox|view\s*ox|v\s*u\s*hox|ve\s*hox|vyou\s*hox|vyu\s*hox|vyuh\s*ox|v\s*box)\b/gi, 'VYUHOX');

  // Normalize phonetic misrecognitions of "Sanjaya"
  text = text.replace(/\b(?:cynthia|sandia|cyn|san\s*jaya|sanjay|sonjaya|sunjaya)\b/gi, 'Sanjaya');

  // Clean duplicate consecutive words common in live STT streaming
  text = text.replace(/\b(\w+)\s+\1\b/gi, '$1');

  // Remove leading fillers
  text = text.replace(/^(?:uh+|um+|ah+|er+)\s+/i, '');

  return text.trim();
}

/**
 * Detects whether captured speech is an echo of Sanjaya's own TTS output.
 * Checks both substring containment AND fuzzy token overlap (>= 50% matching words with length >= 3).
 *
 * Example:
 *   transcript = "These are not found or session expired"
 *   lastSpokenText = "User not found or session expired."
 *   Overlap words: ["not", "found", "session", "expired"] = 4 / 6 (66.7%) -> true (ECHO DETECTED)
 */
export function isLikelyTtsEcho(transcript, lastSpokenText) {
  if (!transcript || typeof transcript !== 'string') return false;
  if (!lastSpokenText || typeof lastSpokenText !== 'string') return false;

  const cleanTranscript = transcript.trim().toLowerCase();
  const cleanSpoken = lastSpokenText.trim().toLowerCase();

  if (!cleanTranscript || !cleanSpoken) return false;

  // 1. Direct substring match (if transcript is contained in lastSpokenText or vice versa)
  if (cleanTranscript.length >= 4) {
    if (cleanSpoken.includes(cleanTranscript) || (cleanSpoken.length >= 10 && cleanTranscript.includes(cleanSpoken))) {
      return true;
    }
  }

  // 2. Fuzzy token overlap for words with length >= 3
  const tokenize = (str) => {
    return str
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .map((w) => w.trim().toLowerCase())
      .filter((w) => w.length >= 3);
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
 */
export function isDuplicateCommand(newText, lastDispatched, cooldownMs = 4000) {
  if (!newText || typeof newText !== 'string') return true;
  if (!lastDispatched || !lastDispatched.text) return false;

  const now = Date.now();
  const timeSinceLast = now - (lastDispatched.ts || 0);

  if (timeSinceLast < cooldownMs) {
    const normNew = newText.trim().toLowerCase();
    const normLast = lastDispatched.text.trim().toLowerCase();
    if (normNew === normLast) {
      return true;
    }
  }

  return false;
}

export default {
  normalizeSanjayaTranscript,
  isLikelyTtsEcho,
  isDuplicateCommand,
};
