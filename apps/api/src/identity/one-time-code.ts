import { randomBytes } from 'node:crypto';

/** Crockford base32: no I, L, O or U, so codes survive being read aloud or retyped. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/**
 * Random code of `length` Crockford base32 characters (5 bits each), grouped for reading.
 * 256 is a multiple of 32, so taking the low 5 bits of each byte is unbiased.
 */
export function generateCode(length: number, groupSize: number): string {
  const bytes = randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i += 1) {
    if (i > 0 && i % groupSize === 0) code += '-';
    code += ALPHABET.charAt((bytes[i] ?? 0) & 31);
  }
  return code;
}

/** Same normalization as the request schemas: upper case, no spaces or hyphens. */
export function normalizeCode(code: string): string {
  return code.toUpperCase().replace(/[\s-]/g, '');
}
