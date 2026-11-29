/**
 * One row of `GET /admin/audit` — what an admin did, and when.
 *
 * `details` is **not** part of this type. The column exists and is written to, but the endpoint
 * does not select it: it is free-form JSON that call sites fill with whatever they had to hand,
 * and one of them records an entire refund result. Omitting it from the type is the second lock
 * on that, after the endpoint's own `select`.
 */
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
    createdAt: string;
}

export interface AuditPage {
    success?: boolean;
    data: AuditEntry[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
}

/** Only what the endpoint accepts. Everything here is applied server-side. */
export interface AuditFilters {
    q: string;
    action: string;
    adminId: string;
    targetId: string;
    page: number;
    pageSize: number;
}

/**
 * The actions recorded today, for the filter's suggestions.
 *
 * A suggestion list, not a closed set: the filter stays a free-text field so an action added to
 * api-v2 after this list was written still works. There is no endpoint that reports the distinct
 * actions, so a `<select>` built from this would silently hide new ones.
 */
export const KNOWN_ACTIONS = [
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

/** `admin_id` is a uuid column; the endpoint answers an empty page for anything else. */
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
