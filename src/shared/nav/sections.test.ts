import { describe, it, expect } from 'vitest';

import { NAV, navFor, landingFor, sectionFor } from './sections';
import { holds, permissionsFor, type Permission } from '../auth/permissions';

/**
 * The sidebar is where a permission becomes visible, so it is where an over-grant becomes
 * obvious. `permissionsFor` on its own only says which strings a role holds; this says what
 * that opens, which is the thing anyone would actually notice was wrong.
 */
const canFor = (role: string) => {
    const granted = permissionsFor(role);
    return (p: Permission) => holds(granted, p);
};

const rowsFor = (role: string) =>
    navFor(canFor(role), role).flatMap(g => g.sections.map(s => s.slug));

describe('navFor', () => {
    /**
     * A Support Agent used to hold `bookings.view`, which is what Bookings and Golf are gated
     * on — so answering "where is my confirmation" came bundled with every reservation in the
     * business and the tee-time catalogue. The linked read is scoped to the conversation and
     * lives on the support routes instead (#114).
     */
    it('gives a Support Agent the inbox and nothing else', () => {
        expect(rowsFor('support_agent')).toEqual(['support']);
    });

    it('does not give a Support Agent the bookings browser or the golf tab', () => {
        const can = canFor('support_agent');
        expect(can('bookings.view')).toBe(false);
        expect(rowsFor('support_agent')).not.toContain('bookings');
        expect(rowsFor('support_agent')).not.toContain('golf');
    });

    it('still lands a Support Agent on the inbox, not on a refusal', () => {
        // An agent must not land on the dashboard they cannot see, nor on /no-access.
        expect(landingFor(canFor('support_agent'))).toBe('/support');
    });

    it('drops a group once nothing in it is visible, rather than showing it empty', () => {
        const groups = navFor(canFor('support_agent'));
        expect(groups).toHaveLength(1);
        expect(groups[0].sections).toHaveLength(1);
    });

    it('keeps the receiving department queue out of the general admin navigation', () => {
        const general = NAV.flatMap(g => g.sections.map(s => s.slug)).filter(s => s !== 'escalations' && !s.startsWith('monitoring/'));
        expect(rowsFor('admin')).toEqual(general);
        expect(landingFor(canFor('admin'))).toBe('/');
    });

    it('lands a staff member with only the department grant directly on their queue', () => {
        const can = (permission: Permission) => permission === 'support.escalations.receive';
        expect(navFor(can).flatMap(g => g.sections.map(s => s.slug))).toEqual(['escalations']);
        expect(landingFor(can)).toBe('/escalations');
    });

    it('gives a customer who reached a staff URL nothing at all', () => {
        expect(rowsFor('user')).toEqual([]);
        expect(landingFor(canFor('user'))).toBe('/no-access');
    });

    it('leaves finance the money screens without the catalogue', () => {
        const rows = rowsFor('finance_manager');
        expect(rows).toContain('payments');
        expect(rows).toContain('reconciliation');
        expect(rows).not.toContain('destinations');
    });
});

describe('sectionFor', () => {
    it('knows a section this console covers', () => {
        expect(sectionFor('reconciliation')?.label).toBe('Reconciliation');
    });

    it('is null for a slug nobody has heard of — which is a 404, not a stub', () => {
        expect(sectionFor('nonsense')).toBeNull();
    });
});
