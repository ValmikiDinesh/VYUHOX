/**
 * src/utils/PdfTextExtractor.js
 * 
 * Clean, zero-dependency server-side PDF text extractor.
 * Extracts text from standard PDF streams (decoding /FlateDecode with zlib)
 * and parses PDF text objects (BT ... ET, Tj, TJ, and literal strings).
 */

import zlib from 'zlib';

export class PdfTextExtractor {
  /**
   * Extract plain text from a PDF Buffer (alias for extractTextFromBuffer)
   * @param {Buffer} buffer
   * @returns {string} extracted text
   */
  static extractText(buffer) {
    return this.extractTextFromBuffer(buffer);
  }

  /**
   * Extract plain text from a PDF Buffer
   * @param {Buffer} buffer
   * @returns {string} extracted text
   */
  static extractTextFromBuffer(buffer) {
    if (!buffer || !Buffer.isBuffer(buffer)) {
      return '';
    }

    // Quick verification: PDF magic number "%PDF-"
    const header = buffer.subarray(0, 8).toString('latin1');
    const isPdf = header.startsWith('%PDF-');

    if (!isPdf) {
      // If it's a plain text or markdown file uploaded with .pdf extension, decode as UTF-8
      const rawText = buffer.toString('utf8').trim();
      if (rawText.length > 0 && !rawText.includes('\0')) {
        return rawText;
      }
      return '';
    }

    const textChunks = [];
    const rawString = buffer.toString('latin1');

    // 1. Find all streams: stream ... endstream
    const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
    let match;

    while ((match = streamRegex.exec(rawString)) !== null) {
      const streamContent = match[1];
      const streamBuffer = Buffer.from(streamContent, 'latin1');

      // Check if this stream is compressed with FlateDecode
      const precedingDict = rawString.substring(Math.max(0, match.index - 500), match.index);
      const isFlate = /Filter\s*\/\s*FlateDecode/i.test(precedingDict);

      let decompressed = null;
      if (isFlate) {
        try {
          decompressed = zlib.inflateSync(streamBuffer).toString('latin1');
        } catch {
          // If zlib header is slightly offset or raw deflate
          try {
            decompressed = zlib.inflateRawSync(streamBuffer).toString('latin1');
          } catch {
            decompressed = null;
          }
        }
      } else {
        decompressed = streamContent;
      }

      if (decompressed) {
        const extracted = this.extractStringsFromPdfStream(decompressed);
        if (extracted) {
          textChunks.push(extracted);
        }
      }
    }

    // 2. Also search for uncompressed (string) Tj / TJ outside streams
    const directText = this.extractStringsFromPdfStream(rawString);
    if (directText && !textChunks.includes(directText)) {
      textChunks.push(directText);
    }

    const consolidated = textChunks
      .join('\n')
      .replace(/\r/g, ' ')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n\s*\n+/g, '\n\n')
      .trim();

    return consolidated;
  }

  /**
   * Parse PDF operands like (text) Tj or [(text) 10 (more)] TJ
   */
  static extractStringsFromPdfStream(streamData) {
    if (!streamData || typeof streamData !== 'string') return '';

    const textPieces = [];

    // Match TJ array: [(...) 20 (...)] TJ
    const tjArrayRegex = /\[(.*?)\]\s*TJ/g;
    let arrMatch;
    while ((arrMatch = tjArrayRegex.exec(streamData)) !== null) {
      const inner = arrMatch[1];
      const stringMatches = inner.match(/\(([^)]*)\)/g) || [];
      const line = stringMatches
        .map((s) => s.slice(1, -1))
        .map((s) => this.unescapePdfString(s))
        .join('');
      if (line.trim().length > 0) {
        textPieces.push(line.trim());
      }
    }

    // Match single Tj: (text) Tj or 'text'
    const tjSingleRegex = /\(([^)]+)\)\s*Tj/g;
    let sMatch;
    while ((sMatch = tjSingleRegex.exec(streamData)) !== null) {
      const line = this.unescapePdfString(sMatch[1]);
      if (line.trim().length > 0) {
        textPieces.push(line.trim());
      }
    }

    // Match general parenthesized text blocks inside BT ... ET
    const btRegex = /BT([\s\S]*?)ET/g;
    let btMatch;
    while ((btMatch = btRegex.exec(streamData)) !== null) {
      const btBlock = btMatch[1];
      const literalMatches = btBlock.match(/\(([^)]+)\)/g) || [];
      for (const lm of literalMatches) {
        const cleaned = this.unescapePdfString(lm.slice(1, -1));
        if (cleaned.trim().length > 2 && !textPieces.includes(cleaned.trim())) {
          textPieces.push(cleaned.trim());
        }
      }
    }

    return textPieces.join(' ');
  }

  static unescapePdfString(str) {
    if (!str) return '';
    return str
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, '\t')
      .replace(/\\\(/g, '(')
      .replace(/\\\)/g, ')')
      .replace(/\\\\/g, '\\')
      .replace(/\\(\d{3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
  }
}
