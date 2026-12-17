import { useState } from 'react';
import { periodLabel, reportDate, type SalesTrend } from './reports';

const amounts = new Intl.NumberFormat('en', { maximumFractionDigits: 4 });

export function SalesChart({ trend, metric = 'Sales' }: { trend: SalesTrend; metric?: 'Sales' | 'Markup' }) {
    const { currency, daysPerPoint, periods } = trend;
    const [index, setIndex] = useState(() =>
        Math.max(
            0,
            periods.findLastIndex((p) => Number(p.amount) !== 0),
        ),
    );
    if (!periods.length) return null;
    const selected = Math.min(index, periods.length - 1);
    const values = periods.map((p) => Number(p.amount));
    const high = Math.max(0, ...values);
    const low = Math.min(0, ...values);
    const span = high - low || 1;
    const baseline = (-100 * low) / span;
    const display = (value: string | null) =>
        value === null ? 'Amount unavailable' : currency + ' ' + amounts.format(Number(value));
    return (
        <div className="mt-5 border-t pt-4">
            <h4 className="mb-3 text-sm font-semibold">
                {daysPerPoint === 1 ? metric + ' by day' : `${metric} per ${daysPerPoint}-day period`} · {currency}
            </h4>
            <div className="grid grid-cols-[auto_1fr] gap-x-3 text-xs text-muted-foreground">
                <div aria-hidden="true" className="flex flex-col justify-between text-right tabular-nums">
                    <span>{amounts.format(high || (low === 0 ? 1 : 0))}</span>
                    <span>{amounts.format(low)}</span>
                </div>
                <div
                    role="group"
                    aria-label={(metric === 'Markup' ? 'Explore markup in ' : 'Explore booked sales in ') + currency}
                    className="relative flex h-24 gap-px border-y"
                >
                    <span
                        aria-hidden="true"
                        className="absolute inset-x-0 border-t"
                        style={{ bottom: baseline + '%' }}
                    />
                    {periods.map((p, i) => (
                        <button
                            key={p.from}
                            type="button"
                            tabIndex={i === selected ? 0 : -1}
                            aria-label={periodLabel(p) + ', ' + display(p.amount)}
                            aria-pressed={i === selected}
                            onClick={() => setIndex(i)}
                            onFocus={() => setIndex(i)}
                            onKeyDown={(e) => {
                                if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                                e.preventDefault();
                                const next =
                                    e.key === 'ArrowLeft'
                                        ? e.currentTarget.previousElementSibling
                                        : e.currentTarget.nextElementSibling;
                                if (next instanceof HTMLButtonElement) next.focus();
                            }}
                            className={`relative min-w-0 flex-1 rounded-t-sm hover:bg-muted ${i === selected ? 'bg-secondary ring-1 ring-inset ring-primary' : ''}`}
                        >
                            {p.amount === null ? (
                                <span aria-hidden="true">?</span>
                            ) : (
                                <span
                                    aria-hidden="true"
                                    className={`absolute inset-x-px rounded-sm ${values[i] < 0 ? 'bg-destructive' : 'bg-primary'}`}
                                    style={{
                                        bottom: ((Math.min(values[i], 0) - low) / span) * 100 + '%',
                                        height: (Math.abs(values[i]) / span) * 100 + '%',
                                    }}
                                />
                            )}
                        </button>
                    ))}
                </div>
                <div className="col-start-2 mt-2 flex justify-between gap-2">
                    <span>{reportDate(periods[0].from)}</span>
                    {periods[0].from !== periods.at(-1)!.to && <span>{reportDate(periods.at(-1)!.to)}</span>}
                </div>
            </div>
            <p className="mt-3 text-sm tabular-nums">
                <strong>{display(periods[selected].amount)}</strong> · {periodLabel(periods[selected])} UTC
            </p>
        </div>
    );
}
