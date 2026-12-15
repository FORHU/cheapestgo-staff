'use client';

import { useState, type FormEvent } from 'react';
import { z } from 'zod';
import { Button } from '@/shared/components/ui/button';

const base = { id: z.string(), prompt: z.string(), type: z.literal('question') };
export const questionSchema = z.discriminatedUnion('input', [
    z.object({ ...base, input: z.literal('date_range') }),
    z.object({ ...base, input: z.literal('guests') }),
    z.object({ ...base, input: z.literal('choice'), options: z.array(z.object({ value: z.string(), label: z.string() })).min(1) }),
]);
export type Question = z.infer<typeof questionSchema>;

export function QuestionBlock({ question, answered, busy, onAnswer }: {
    question: Question; answered: boolean; busy: boolean; onAnswer: (message: string) => void;
}) {
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [adults, setAdults] = useState(1);
    const [children, setChildren] = useState(0);
    const [choice, setChoice] = useState('');
    function submit(e: FormEvent) {
        e.preventDefault();
        if (answered || busy) return;
        if (question.input === 'date_range' && from && to > from) onAnswer(from + ' to ' + to);
        if (question.input === 'guests') onAnswer(adults + (adults === 1 ? ' adult' : ' adults') + ', ' + children + (children === 1 ? ' child' : ' children'));
        if (question.input === 'choice' && question.options.some(o => o.value === choice)) onAnswer(choice);
    }
    return <form onSubmit={submit} className="mt-3 rounded-xl border bg-background p-4"><fieldset disabled={answered || busy} className="space-y-3">
        <legend className="mb-2 font-medium">{question.prompt}</legend>
        {answered ? <span className="text-sm text-positive">Answer sent</span> : <>
            {question.input === 'date_range' && <div className="flex flex-wrap gap-3">
                <label className="grid gap-1 text-sm">Arrival<input className="staff-field" type="date" required value={from} onChange={e => setFrom(e.target.value)} /></label>
                <label className="grid gap-1 text-sm">Departure<input className="staff-field" type="date" required min={from || undefined} value={to} onChange={e => setTo(e.target.value)} /></label>
            </div>}
            {question.input === 'guests' && <div className="flex flex-wrap gap-3">
                <label className="grid gap-1 text-sm">Adults<input className="staff-field w-24" type="number" required min={1} value={adults} onChange={e => setAdults(e.target.valueAsNumber || 0)} /></label>
                <label className="grid gap-1 text-sm">Children<input className="staff-field w-24" type="number" required min={0} value={children} onChange={e => setChildren(e.target.valueAsNumber || 0)} /></label>
            </div>}
            {question.input === 'choice' && <label className="grid gap-1 text-sm">Choose an option<select className="staff-field w-fit" required value={choice} onChange={e => setChoice(e.target.value)}>
                <option value="">Select…</option>{question.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>}
            <Button size="sm" disabled={question.input === 'date_range' && (!from || to <= from)}>Send answer</Button>
        </>}
    </fieldset></form>;
}
