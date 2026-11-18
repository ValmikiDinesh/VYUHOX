/**
 * sanjayaSpeechUtils.js
 * Speech transcript phonetic normalizations and cleaning utilities.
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
