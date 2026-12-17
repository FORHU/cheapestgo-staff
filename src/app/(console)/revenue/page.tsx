import { ReportsPage } from '@/features/reports/ReportsPage';

export default async function RevenuePage({ searchParams }: { searchParams: Promise<{ report?: string }> }) {
    const { report } = await searchParams;
    return <ReportsPage initial="revenue" report={report === 'commission' || report === 'markup' ? report : 'revenue'} />;
}
