import { SalesChart } from './SalesChart';
import type { Report, SalesTrend, Summary } from './reports';

const format = new Intl.NumberFormat('en', { maximumFractionDigits: 4 });
export const readable = (value: string) => value.replace(/_/g, ' ').replace(/^\w/, (letter) => letter.toUpperCase());

export type Bar = { label: string; value: number };

export function RankedBars({ rows, currency = '', shareOf }: { rows: Bar[]; currency?: string; shareOf?: number }) {
    const min = Math.min(0, ...rows.map((row) => row.value));
    const max = shareOf ?? Math.max(0, ...rows.map((row) => row.value));
    const span = max - min || 1;
    const zero = (-min / span) * 100;
    return (
        <ul className="space-y-3.5">
            {[...rows]
                .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
                .map(({ label, value }) => (
                    <li key={label}>
                        <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                            <span>{label}</span>
                            <span className="font-semibold tabular-nums">
                                {currency && currency + ' '}
                                {format.format(value)}
                                {!!shareOf && (
                                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                                        {Math.round((100 * value) / shareOf)}%
                                    </span>
                                )}
                            </span>
                        </div>
                        <div aria-hidden="true" className="relative h-2 rounded-sm bg-muted">
                            {min < 0 && (
                                <span
                                    className="absolute -top-0.5 h-3 w-px bg-muted-foreground"
                                    style={{ left: zero + '%' }}
                                />
                            )}
                            <span
                                className={`absolute h-full rounded-sm ${value < 0 ? 'bg-destructive' : 'bg-primary'}`}
                                style={{
                                    left: ((Math.min(value, 0) - min) / span) * 100 + '%',
                                    width: (Math.abs(value) / span) * 100 + '%',
                                }}
                            />
                        </div>
                    </li>
                ))}
        </ul>
    );
}

const outcomeTitles = {
    bookings: 'Booking outcomes',
    suppliers: 'Booking outcomes by supplier',
    refunds: 'Refund requests by outcome',
    support: 'First staff reply',
} as const;

export function ReportCharts({ report, groups, sales }: { report: Report; groups: Summary[]; sales?: SalesTrend[] }) {
    if (report === 'revenue' || report === 'commission' || report === 'markup') {
        const panels = new Map<string, { title: string; currency: string; rows: Bar[] }>();
        for (const g of groups) {
            if (g.value === null || !g.currency) continue;
            const title = report === 'markup' ? 'Recorded hotel markup' : g.segment;
            const key = title + '/' + g.currency;
            const panel = panels.get(key) ?? { title, currency: g.currency, rows: [] };
            panel.rows.push({ label: g.brand + ' · ' + (report === 'markup' ? g.segment : g.product), value: Number(g.value) });
            panels.set(key, panel);
        }
        const missing = groups.reduce((sum, g) => sum + (g.value === null ? g.count : 0), 0);
        return (
            <div className="grid items-start gap-4 lg:grid-cols-[repeat(auto-fit,minmax(22rem,1fr))]">
                {[...panels].map(([key, { title, currency, rows }]) => {
                    const trend = sales?.find((s) => s.currency === currency);
                    return (
                        <figure key={key} className="surface p-5 sm:p-6">
                            <figcaption className="section-title">
                                {title} · {currency}
                            </figcaption>
                            <p className="mt-2 text-3xl font-semibold tabular-nums">
                                {currency} {format.format(rows.reduce((sum, r) => sum + r.value, 0))}
                            </p>
                            <p className="mb-5 mt-1 text-sm text-muted-foreground">
                                {report === 'revenue'
                                    ? 'Total booked sales before refunds'
                                    : report === 'markup' ? 'Markup before payment fees and refunds' : title + ' across the products shown'}
                                {trend && rows.length === 1 && ' · ' + rows[0].label}
                            </p>
                            {(!trend || rows.length > 1) && <RankedBars rows={rows} currency={currency} />}
                            {trend && <SalesChart key={trend.periods[0]?.from} trend={trend} metric={report === 'markup' ? 'Markup' : 'Sales'} />}
                        </figure>
                    );
                })}
                {missing > 0 && (
                    <p className="text-sm text-muted-foreground">
                        {missing.toLocaleString()} {missing === 1 ? 'entry has' : 'entries have'} no recorded amount.
                        See the breakdown below.
                    </p>
                )}
            </div>
        );
    }
    const counts = new Map<string, number>();
    for (const g of groups) {
        const status = readable(g.segment);
        const label = report === 'suppliers' ? g.supplier + ' · ' + status : status;
        counts.set(label, (counts.get(label) ?? 0) + g.count);
    }
    const total = groups.reduce((sum, g) => sum + g.count, 0);
    return (
        <figure className="surface grid gap-5 p-5 sm:p-6 md:grid-cols-[minmax(12rem,1fr)_2fr] md:gap-10">
            <figcaption>
                <h3 className="section-title">{outcomeTitles[report]}</h3>
                <p className="mt-2 text-3xl font-semibold tabular-nums">{total.toLocaleString()}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                    {report === 'support'
                        ? 'Chat windows opened, including those without a customer message'
                        : report === 'refunds'
                          ? 'Refund requests in this period'
                          : 'Bookings and attempts in this period'}
                </p>
            </figcaption>
            <RankedBars rows={Array.from(counts, ([label, value]) => ({ label, value }))} shareOf={total} />
        </figure>
    );
}
