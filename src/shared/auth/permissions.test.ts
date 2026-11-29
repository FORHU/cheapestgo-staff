import { describe, it, expect } from 'vitest';
import { isPermission, resolvePermissions, permissionsFor, holds } from './permissions';

/**
 * `resolvePermissions` is what `useSession` actually draws from (#107) — the API's list wins
 * whenever `/auth/me` sent one, `BY_ROLE` is only the fallback for a response that predates
 * this field entirely.
 */

describe('isPermission', () => {
    it('accepts a real permission and refuses anything it does not recognise', () => {
        expect(isPermission('users.manage')).toBe(true);
        expect(isPermission('users.delete')).toBe(false);
        expect(isPermission(42)).toBe(false);
        expect(isPermission(null)).toBe(false);
    });
});

describe('resolvePermissions', () => {
    it('uses the API list when one is sent, not the role fallback', () => {
        const result = resolvePermissions(['users.manage'], 'admin');
        expect(result).toEqual(['users.manage']);
    });

    it('treats an empty API list as a real answer — admin would otherwise fall back to everything', () => {
        const result = resolvePermissions([], 'admin');
        expect(result).toEqual([]);
    });

    it('drops anything in the API list this console does not recognise, rather than trusting it blind', () => {
        const result = resolvePermissions(['users.manage', 'some.future.permission'], 'admin');
        expect(result).toEqual(['users.manage']);
    });

    it('falls back to the role map only when the API sent no list at all', () => {
        const result = resolvePermissions(undefined, 'support_agent');
        expect(result).toEqual(permissionsFor('support_agent'));
        expect(result.length).toBeGreaterThan(0);
    });

    it('falls back to nothing for an unrecognised role, same as permissionsFor', () => {
        expect(resolvePermissions(undefined, 'some-made-up-role')).toEqual([]);
    });

    it('reads a null list as sent-but-empty, never as missing — admin must not get BY_ROLE', () => {
        expect(resolvePermissions(null, 'admin')).toEqual([]);
    });

    it('grants nothing, and does not throw, when the field is not a list at all', () => {
        const notAList = { 'users.manage': true } as unknown as readonly string[];
        expect(resolvePermissions(notAList, 'admin')).toEqual([]);
    });
});

describe('holds', () => {
    it('is true only for a permission actually in the granted list', () => {
        const granted = resolvePermissions(['support.conversations.reply'], null);
        expect(holds(granted, 'support.conversations.reply')).toBe(true);
        expect(holds(granted, 'support.conversations.assign')).toBe(false);
    });

    it('is false against an undefined grant, not a throw', () => {
        expect(holds(undefined, 'dashboard.view')).toBe(false);
    });
});
