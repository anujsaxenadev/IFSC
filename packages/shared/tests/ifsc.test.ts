import { describe, expect, it } from 'vitest';
import { formatIfsc, normalizeIfsc, parseIfsc, validateIfsc } from '../src/domain/ifsc.js';

describe('normalizeIfsc', () => {
  it('trims and upper-cases input', () => {
    expect(normalizeIfsc('  hdfc0000001 ')).toBe('HDFC0000001');
  });
});

describe('parseIfsc', () => {
  it('splits an IFSC code into bank, zero and branch parts', () => {
    expect(parseIfsc('HDFC0000001')).toEqual({
      bankCode: 'HDFC',
      zero: '0',
      branchCode: '000001',
    });
  });

  it('accepts lower case input', () => {
    expect(parseIfsc('icic0abc123').bankCode).toBe('ICIC');
  });

  it('round-trips through formatIfsc', () => {
    const parts = parseIfsc('SBIN0012345');
    expect(formatIfsc(parts)).toBe('SBIN0012345');
  });

  it('throws for malformed codes', () => {
    expect(() => parseIfsc('HDFC1000001')).toThrow(/Invalid IFSC/);
    expect(() => parseIfsc('SHORT')).toThrow(/Invalid IFSC/);
  });
});

describe('validateIfsc', () => {
  it('accepts a valid IFSC code', () => {
    const result = validateIfsc(' hdfc0000001 ');
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.ifsc).toBe('HDFC0000001');
      expect(result.parts.branchCode).toBe('000001');
    }
  });

  it('flags an empty code', () => {
    const result = validateIfsc('   ');
    expect(result.valid).toBe(false);
    expect(result.issues[0]?.message).toMatch(/Enter an IFSC code/);
  });

  it('flags a wrong length', () => {
    const result = validateIfsc('HDFC000000');
    expect(result.valid).toBe(false);
    expect(result.issues[0]?.message).toMatch(/11 characters/);
  });

  it('flags the fifth character when it is not zero', () => {
    const result = validateIfsc('HDFC1000001');
    expect(result.valid).toBe(false);
    expect(result.issues[0]?.message).toMatch(/4 letters, a 0/);
  });

  it('flags non-alphanumeric branch codes', () => {
    expect(validateIfsc('HDFC0-00001').valid).toBe(false);
  });
});
