/**
 * What the Customer column shows: the booker's name when the row has one, or enough of the
 * user id to tell rows apart otherwise — never blank, which reads as a loading fault rather
 * than as a booking with no identifiable customer.
 */
export function customerDisplay(booking: { customerName?: string; userId: string }): string {
    const name = booking.customerName?.trim();
    if (name) return name;
    return booking.userId ? booking.userId.slice(0, 8) : '—';
}
