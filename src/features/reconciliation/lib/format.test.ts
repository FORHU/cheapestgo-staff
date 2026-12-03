import { describe, it, expect } from 'vitest';

import { stripeMoney, when } from './format';

/**
 * The zero-decimal rule is the only logic on this screen that can be wrong *and* look right:
 * every figure it prints is a real charge somebody is about to repair a booking against.
 */
describe('stripeMoney', () => {
    it('divides by 100 for a currency that has minor units', () => {
        expect(stripeMoney(12345, 'usd')).toBe('123.45 USD');
    });

    it('leaves a zero-decimal currency alone', () => {
        // KRW is AirangGo's charge currency, so this is the common path, not the edge.
        expect(stripeMoney(120000, 'krw')).toBe('120,000 KRW');
        expect(stripeMoney(5000, 'jpy')).toBe('5,000 JPY');
    });

    it('reads the currency case-insensitively and prints it upper case', () => {
        expect(stripeMoney(120000, 'KRW')).toBe('120,000 KRW');
        expect(stripeMoney(100, 'Usd')).toBe('1 USD');
    });

    it('does not round a minor-unit amount away', () => {
        expect(stripeMoney(1, 'usd')).toBe('0.01 USD');
    });
});

describe('when', () => {
    it('gives an em dash for nothing and for nonsense', () => {
        expect(when(null)).toBe('—');
        expect(when('not a date')).toBe('—');
    });

    it('formats a real timestamp', () => {
        expect(when('2026-01-02T03:04:05.000Z')).toContain('2026');
    });
});
