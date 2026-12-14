import { Flag, Hotel, Plane } from 'lucide-react';
import type { AdminBooking } from '../types';

export const products = { flight: { label: 'Flight', Icon: Plane }, hotel: { label: 'Hotel', Icon: Hotel }, golf: { label: 'Golf', Icon: Flag } };

export function money(booking: AdminBooking) {
    if (booking.amountKnown === false) return 'Not recorded';
    try {
        return new Intl.NumberFormat(undefined, { style: 'currency', currency: booking.currency, currencyDisplay: 'code' }).format(booking.totalAmount);
    } catch {
        return `${booking.totalAmount.toLocaleString()} ${booking.currency}`;
    }
}

export function booked(value: string) {
    const parsed = new Date(value);
    return Number.isFinite(parsed.getTime())
        ? parsed.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
}

const labels: Record<string, string> = {
    cancel_failed: 'Cancellation failed', cancel_requested: 'Cancellation requested',
    pnr_created: 'Airline reference created', awaiting_ticket: 'Awaiting ticket', needs_review: 'Needs review',
};
export function statusLabel(status: string) {
    const key = status.toLowerCase();
    return labels[key] ?? (key.charAt(0).toUpperCase() + key.slice(1)).replaceAll('_', ' ');
}
