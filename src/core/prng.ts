import type { DifficultyLevel } from './types';

/**
 * Mulberry32 deterministic PRNG — identical output across JS, Kotlin, and Swift.
 */
export function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function next(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministic 32-bit FNV-1a hash from any string to a numeric seed.
 */
export function hashStringToSeed(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function generateDuelCode(level: DifficultyLevel): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `S${level}-${num}`;
}

export interface ParsedDuelCode {
  valid: boolean;
  normalized: string;
  level: DifficultyLevel;
  seedNumber: number;
}

export function parseDuelCode(raw: string): ParsedDuelCode {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, '');
  const match = /^S([123])-?(\d{4})$/.exec(cleaned);
  if (!match) {
    return {
      valid: false,
      normalized: cleaned,
      level: 1,
      seedNumber: 0,
    };
  }
  const level = Number(match[1]) as DifficultyLevel;
  const digits = match[2];
  const normalized = `S${level}-${digits}`;
  return {
    valid: true,
    normalized,
    level,
    seedNumber: hashStringToSeed(`SALZCOACH-AT-${normalized}`),
  };
}

/**
 * Compact 4-character verification checksum for class duel result cards.
 */
export function computeResultCheckCode(params: {
  duelCode: string;
  score: number;
  correct: number;
  timeMs: number;
  nickname: string;
}): string {
  const payload = `${params.duelCode.toUpperCase()}|${params.score}|${params.correct}|${Math.round(params.timeMs / 1000)}|${params.nickname.trim().toLowerCase()}`;
  const hash = hashStringToSeed(payload);
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let out = '';
  let val = hash;
  for (let i = 0; i < 4; i++) {
    out += alphabet[val % alphabet.length];
    val = Math.floor(val / alphabet.length);
  }
  return out;
}

export function shuffleDeterministic<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
