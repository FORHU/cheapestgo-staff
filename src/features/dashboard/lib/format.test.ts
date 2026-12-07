import { describe, it, expect } from 'vitest';
import { count, money } from './format';

describe('count', () => {
    it('groups thousands the same way for any locale-independent figure', () => {
        expect(count(0)).toBe('0');
        expect(count(1234567)).toBe('1,234,567');
    });
});

describe('money', () => {
    it('formats a recognised currency code with no decimal places', () => {
        expect(money(1500, 'USD')).toBe('$1,500');
    });

    it('rounds rather than truncates when formatting without decimals', () => {
        expect(money(1500.6, 'USD')).toBe('$1,501');
    });

    it('falls back to a bare figure plus the code when Intl does not recognise it', () => {
        expect(money(1500, 'NOTACODE')).toBe('1,500 NOTACODE');
    });
});
