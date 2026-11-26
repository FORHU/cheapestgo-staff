import { z } from 'zod';

/**
 * `NEXT_PUBLIC_*` is inlined into JavaScript served to the browser. Nothing secret belongs
 * here — and on this console that is a short list, because the API is same-origin and the
 * session is a cookie the browser attaches by itself.
 */
const schema = z.object({
    NEXT_PUBLIC_API_URL:    z.string().min(1).default('/api/v2'),
    NEXT_PUBLIC_ADMIN_HOST: z.string().optional(),
});

const parsed = schema.safeParse({
    NEXT_PUBLIC_API_URL:    process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_ADMIN_HOST: process.env.NEXT_PUBLIC_ADMIN_HOST,
});

if (!parsed.success) {
    throw new Error(`Environment is not usable:\n${parsed.error.issues.map(i => `  ${i.path.join('.')}: ${i.message}`).join('\n')}`);
}

export const env = parsed.data;
