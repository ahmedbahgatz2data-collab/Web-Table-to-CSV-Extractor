import { ExtractedTable } from '../types/table.js';

/**
 * Normalizes a table header for fuzzy/similarity comparison
 */
function normalizeHeader(h: string): string {
  return (h || '')
    .toLowerCase()
    .replace(/\[.*?\]|\(.*?\)/g, '') // drop units like [mm], (ppm)
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, ' ')
    .trim();
}

/**
 * Computes Jaccard similarity (0..1) between two tables' normalized headers
 */
export function computeHeaderSimilarity(headersA: string[], headersB: string[]): number {
  const setA = new Set(headersA.map(normalizeHeader).filter(Boolean));
  const setB = new Set(headersB.map(normalizeHeader).filter(Boolean));
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  setA.forEach((token) => {
    if (setB.has(token)) intersection++;
  });

  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Checks whether a candidate table matches the target table by:
 * 1. Exact case-insensitive name match, OR
 * 2. Header similarity >= threshold (default 0.6) when targetHeaders are provided
 */
export function doesTableMatch(
  candidate: ExtractedTable,
  targetTitle: string,
  targetHeaders?: string[],
  similarityThreshold: number = 0.6
): boolean {
  const targetLower = (targetTitle || '').toLowerCase().trim();
  const candLower = (candidate.name || '').toLowerCase().trim();

  if (targetLower && candLower === targetLower) {
    return true;
  }

  if (targetHeaders && targetHeaders.length >= 2) {
    const similarity = computeHeaderSimilarity(candidate.headers, targetHeaders);
    if (similarity >= similarityThreshold) {
      return true;
    }
  }

  return false;
}
