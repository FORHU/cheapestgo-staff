import ConsoleLayout from '@/shared/nav/ConsoleLayout';

export const dynamic = 'force-dynamic';

export default function Layout({ children }: { children: React.ReactNode }) {
    return <ConsoleLayout hasAirangGoApi={Boolean(process.env.AIRANGGO_API_ORIGIN)}>{children}</ConsoleLayout>;
}
