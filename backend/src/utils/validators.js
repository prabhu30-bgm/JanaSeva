import crypto from 'crypto';

/**
 * Strictly parses a positive integer without allowing floats (e.g. 1.5) or trailing characters (e.g. "2abc").
 * Returns null if invalid.
 */
export function parseStrictPositiveInt(value, { min = 1, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (value === null || value === undefined || typeof value === 'boolean' || Array.isArray(value)) {
    return null;
  }

  let parsed = null;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || !Number.isInteger(value)) return null;
    parsed = value;
  } else if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    parsed = Number.parseInt(trimmed, 10);
  } else {
    return null;
  }

  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
    return null;
  }

  return parsed;
}

/**
 * Generate a collision-resistant identifier using crypto.randomBytes
 */
export function generateCryptoId(prefix, byteLength = 5) {
  const token = crypto.randomBytes(byteLength).toString('hex').toUpperCase();
  return prefix ? `${prefix}-${token}` : token;
}

/**
 * Generate an upper-case alphanumeric collection pass code using crypto.randomBytes
 */
export function generatePassCode(prefix = 'PASS') {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // excludes ambiguous 0/O/1/I
  const bytes = crypto.randomBytes(8);
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return `${prefix}-${code}`;
}

export default {
  parseStrictPositiveInt,
  generateCryptoId,
  generatePassCode
};
