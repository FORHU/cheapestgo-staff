'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';

import * as api from '@/features/golf/api/golf.api';

export const golfKeys = {
    all: ['golf'] as const,
    courses: (page: number, pageSize: number, q: string) =>
        [...golfKeys.all, 'courses', { page, pageSize, q }] as const,
    schedules: (courseId: string) => [...golfKeys.all, 'schedules', courseId] as const,
    extras: (courseId: string) => [...golfKeys.all, 'extras', courseId] as const,
};

/** `keepPreviousData` so paging or searching does not blank the table underneath. */
export function useGolfCourses(page: number, pageSize: number, q: string, enabled: boolean) {
    return useQuery({
        queryKey: golfKeys.courses(page, pageSize, q),
        queryFn: () => api.fetchCourses(page, pageSize, q),
        staleTime: 60_000,
        placeholderData: keepPreviousData,
        enabled,
    });
}

/**
 * Both of these fetch only once a course is open.
 *
 * `retry: false` because a 404 here is an answer — an unknown or malformed course id — and
 * retrying it three times only delays saying so.
 */
export function useCourseSchedules(courseId: string | null) {
    return useQuery({
        queryKey: golfKeys.schedules(courseId ?? ''),
        queryFn: () => api.fetchSchedules(courseId!),
        enabled: courseId !== null,
        staleTime: 60_000,
        retry: false,
    });
}

export function useCourseExtras(courseId: string | null) {
    return useQuery({
        queryKey: golfKeys.extras(courseId ?? ''),
        queryFn: () => api.fetchExtras(courseId!),
        enabled: courseId !== null,
        staleTime: 60_000,
        retry: false,
    });
}
