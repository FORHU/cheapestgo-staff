import { describe, expect, it } from 'vitest';
import { describeRule, fromPercent, pct } from './format';

describe('markup figures', () => {
    it('shows decimals as percentages and reads them back without float noise', () => {
        expect(pct(0.072)).toBe('7.2%');
        expect(fromPercent('7.2')).toBe(0.072);
        expect(fromPercent('12')).toBe(0.12);
    });

    it('names a rule by product, brand and route', () => {
        expect(describeRule({ product: 'flight', brand: null, origin: 'PH', destination: 'NRT' })).toBe('Flights · Both brands · PH → NRT');
        expect(describeRule({ product: 'flight', brand: 'AirangGo', origin: null, destination: 'JP' })).toBe('Flights · AirangGo · anywhere → JP');
        expect(describeRule({ product: 'hotel', brand: 'CheapestGo', origin: null, destination: null })).toBe('Hotels · CheapestGo');
    });
});
