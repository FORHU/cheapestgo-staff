import { http } from '@/shared/lib/http';
import type { CoursesPage, ExtraOffer, TeeTimeSchedule, Wrapped } from '@/features/golf/types';

/**
 * Reads only. Nothing in this module is a write.
 *
 * The admin Golf API also offers create, update, status, delete, schedule add/remove, extras
 * replace and booking confirm/decline/cancel. None of them is reachable from this console: a
 * function that is not written cannot be called by mistake.
 */

/**
 * One page of the curated catalogue.
 *
 * Server-side search on **name, city or country** (`ILIKE`), ordered `updated_at DESC, name`,
 * with a real `COUNT(*)` — so counts are exact and nothing is narrowed on the client. `pageSize`
 * defaults to 20 server-side and is capped at 100.
 *
 * There is no status parameter: the `WHERE` matches only those three text columns. That is why
 * this screen offers no status filter — see the note on the page.
 */
export function fetchCourses(page: number, pageSize: number, q: string): Promise<CoursesPage> {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (q) params.set('q', q);
    return http.get<CoursesPage>(`/admin/golf/courses?${params.toString()}`);
}

/**
 * The tee-time schedules of one course.
 *
 * A 404 covers both an unknown course and a malformed id — the service refuses a non-UUID as an
 * unknown course rather than handing it to Postgres to fail as an invalid uuid.
 */
export function fetchSchedules(courseId: string): Promise<Wrapped<TeeTimeSchedule[]>> {
    return http.get<Wrapped<TeeTimeSchedule[]>>(
        `/admin/golf/courses/${encodeURIComponent(courseId)}/schedules`,
    );
}

/** What the course offers alongside a tee time. Same 404 behaviour as schedules. */
export function fetchExtras(courseId: string): Promise<Wrapped<ExtraOffer[]>> {
    return http.get<Wrapped<ExtraOffer[]>>(
        `/admin/golf/courses/${encodeURIComponent(courseId)}/extras`,
    );
}
