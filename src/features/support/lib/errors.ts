/**
 * Zero imports, on purpose: this is the one piece of `Thread.tsx` worth unit-testing, and
 * importing the component itself would pull in every `@/`-aliased UI module behind it — none of
 * which Vitest resolves here (no `vitest.config.ts` maps that alias; only Next's build does).
 * Duck-typing `code` rather than `instanceof ApiError` keeps it that way.
 */
export function actionErrorMessage(error: unknown): string {
    const code = (error as { code?: unknown } | null | undefined)?.code;
    if (code === 'SUPPORT_NOT_YOURS') {
        return 'This chat was reassigned while you were looking — reload to see who holds it now.';
    }
    return "That didn't work. Try again.";
}
