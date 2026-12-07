import { describe, it, expect } from 'vitest';
import { actionErrorMessage } from './errors';

describe('actionErrorMessage', () => {
    it('names reassignment specifically for SUPPORT_NOT_YOURS', () => {
        expect(actionErrorMessage({ code: 'SUPPORT_NOT_YOURS' })).toBe(
            'This chat was reassigned while you were looking — reload to see who holds it now.',
        );
    });

    it('falls back to a generic retry message for any other error code', () => {
        expect(actionErrorMessage({ code: 'INTERNAL_ERROR' })).toBe("That didn't work. Try again.");
    });

    it('falls back to the generic message when there is no code at all', () => {
        expect(actionErrorMessage(new Error('network down'))).toBe("That didn't work. Try again.");
        expect(actionErrorMessage(null)).toBe("That didn't work. Try again.");
        expect(actionErrorMessage(undefined)).toBe("That didn't work. Try again.");
    });
});
