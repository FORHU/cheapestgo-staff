export interface AuditEntry {
    id: string;
    action: string;
    /**
     * Null on rows written before the identity fix, and on any row whose writer had no session
     * — `adminSettings.logAction` accepts an absent admin. A dash, not a guess.
     */
    adminId: string | null;
    adminEmail: string | null;
    /** What the action was about: a booking reference, a payment intent, a course id. */
    targetId: string | null;
    actorRole: string | null;
    reason: string | null;
    previousValue: unknown;
    newValue: unknown;
    details: unknown;
    correlationId: string | null;
    createdAt: string;
}

export interface AuditPage {
    success?: boolean;
    items: AuditEntry[];
    total: number;
    page: number;
}

/** Only what the endpoint accepts. Everything here is applied server-side. */
export interface AuditFilters {
    staff: string;
    action: string;
    resource: string;
    from: string;
    to: string;
}

/**
 * The actions recorded today, for the filter's suggestions.
 *
 * A suggestion list, not a closed set: the filter stays a free-text field so an action added to
 * api-v2 after this list was written still works. There is no endpoint that reports the distinct
 * actions, so a `<select>` built from this would silently hide new ones.
 */
export const KNOWN_ACTIONS = [
    'permission_refused',
    'refund_requested',
    'refund_approved',
    'refund_execution_started',
    'refund_pending',
    'refund_complete',
    'refund_failed',
    'refund_confirmation_unknown',
    'flight_cancel',
    'golf_booking_cancel',
    'golf_booking_confirm',
    'golf_booking_decline',
    'golf_course_create',
    'golf_course_delete',
    'golf_course_publish',
    'golf_course_unpublish',
    'golf_course_update',
    'golf_extras_update',
    'golf_schedule_create',
    'golf_schedule_delete',
    'hotel_cancel',
    'hotel_cancel_refund_override',
    'payment_evidence_exported',
    'payment_evidence_viewed',
    'refund_booking',
    'refund_skipped_already_refunded',
    'run_cron',
    'update_settings',
] as const;
