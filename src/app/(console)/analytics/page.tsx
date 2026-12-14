import { ReportsPage } from '@/features/reports/ReportsPage';

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ report?: string }> }) {
    const { report } = await searchParams;
    return <ReportsPage initial="bookings" report={report === 'suppliers' || report === 'refunds' ? report : 'bookings'} />;
}
