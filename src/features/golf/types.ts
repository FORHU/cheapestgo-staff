/**
 * The curated golf catalogue, as the admin Golf API returns it.
 *
 * These are hand-added courses, not supplier inventory — the supplier integration (api-v2 #72,
 * app-v2 #55) is a separate, unstarted effort. Everything here is already built and populated.
 *
 * Every read is `{ success: true, ... }` with the payload spread onto the flag, the same shape
 * `/admin/destinations` and the payments routes use.
 */
export const GOLF_COURSE_STATUSES = ['draft', 'published'] as const;
export type GolfCourseStatus = (typeof GOLF_COURSE_STATUSES)[number];

export interface GolfCourse {
    id: string;
    slug: string;
    name: string;
    country: string;
    city: string;
    address: string | null;
    description: string;
    holes: number;
    par: number | null;
    /** A guide "from" price per player in `currency`. Never a quote. */
    greenFeeFrom: number | null;
    currency: string;
    /** In display order; the first is the cover. */
    imageUrls: string[];
    amenities: string[];
    status: GolfCourseStatus;
    createdAt: string;
    updatedAt: string;
    /** IANA name; tee times are made on this clock. Null blocks schedule creation server-side. */
    timezone: string | null;
    bookingWindowDays: number;
    freeCancelHours: number;
    scheduleCount: number;
    /** A time zone and at least one schedule: the course can have tee times. Derived by api-v2. */
    bookable: boolean;
}

export interface TeeTimeSchedule {
    id: string;
    courseId: string;
    name: string;
    /** 0 = Sunday … 6 = Saturday, on the course's clock. */
    daysOfWeek: number[];
    /** "HH:MM", course-local. */
    firstTee: string;
    lastTee: string;
    intervalMinutes: number;
    spots: number;
    /** In the course's currency. */
    pricePerPlayer: number;
    createdAt: string;
}

/** What a course offers on top of the tee time, priced per item in the course's currency. */
export interface ExtraOffer {
    code: string;
    price: number;
}

/**
 * Labels for the five extra codes, mirroring api-v2's own `EXTRA_NAMES_EN`.
 *
 * A closed set in `lib/golf/extras.ts`, so these are display names for known values rather than
 * data this console invented. An unrecognised code falls back to its raw value.
 */
export const EXTRA_LABELS: Record<string, string> = {
    club_rental: 'Club rental',
    caddie: 'Caddie',
    cart: 'Golf cart',
    lessons: 'Golf lesson',
    range_balls: 'Bucket of range balls',
};

/** `readPage` in api-v2: `pageSize` defaults to 20 and is capped at 100. */
export interface CoursesPage {
    success?: boolean;
    data: GolfCourse[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
}

export interface Wrapped<T> {
    success?: boolean;
    data: T;
}
