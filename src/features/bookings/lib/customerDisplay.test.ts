import { describe, it, expect } from 'vitest';

import { customerDisplay } from './customerDisplay';

/**
 * `BookingsTable` renders a `<table>` from React — this project has no jsdom or React
 * Testing Library installed to mount it with, and no `vitest.config.ts` to resolve its `@/`
 * imports (`shared/components/ui/badge`, `StatusBadge`) even if it could. `customerDisplay` is
 * the whole decision the Customer column renders, pulled out so it can be tested directly: a
 * plain function, a plain object, no DOM.
 */
describe('customerDisplay', () => {
    it('shows a hotel booking\'s customer name', () => {
        expect(customerDisplay({ customerName: 'Juan Dela Cruz', userId: 'u-1' })).toBe('Juan Dela Cruz');
    });

    it('shows a flight booking\'s customer name', () => {
        expect(customerDisplay({ customerName: 'Maria Santos', userId: 'u-2' })).toBe('Maria Santos');
    });

    it('trims the name before display', () => {
        expect(customerDisplay({ customerName: '  Juan Dela Cruz  ', userId: 'u-1' })).toBe('Juan Dela Cruz');
    });

    it('falls back to the truncated user id when the name is missing', () => {
        expect(customerDisplay({ userId: 'abcdefgh-1234-5678' })).toBe('abcdefgh');
    });

    it('falls back to the truncated user id when the name is empty', () => {
        expect(customerDisplay({ customerName: '', userId: 'abcdefgh-1234-5678' })).toBe('abcdefgh');
    });

    it('falls back to the truncated user id when the name is whitespace-only', () => {
        expect(customerDisplay({ customerName: '   ', userId: 'abcdefgh-1234-5678' })).toBe('abcdefgh');
    });

    it('shows an em dash when both the name and the user id are missing', () => {
        expect(customerDisplay({ userId: '' })).toBe('—');
        expect(customerDisplay({ customerName: '   ', userId: '' })).toBe('—');
    });
});
