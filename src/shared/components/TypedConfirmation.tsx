'use client';

import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/shared/components/ui/button';

interface Confirmation {
    title: string;
    phrase: string;
    consequence: string;
    details: Record<string, string>;
    onConfirm: () => void;
}

/** The displayed details and the callback come from the same opening of the dialog. */
export function useTypedConfirmation() {
    const [review, setReview] = useState<Confirmation | null>(null);
    return {
        confirm: setReview,
        dialog: review && <TypedConfirmation review={review} dismiss={() => setReview(null)} />,
    };
}

function TypedConfirmation({ review, dismiss }: { review: Confirmation; dismiss: () => void }) {
    const ref = useRef<HTMLDialogElement>(null);
    const [typed, setTyped] = useState('');
    const id = useId();

    useLayoutEffect(() => {
        const modal = ref.current!;
        modal.showModal();
        return () => modal.close();
    }, []);

    function close() {
        ref.current?.close();
        dismiss();
    }

    return <dialog ref={ref} aria-labelledby={id} aria-describedby={id + '-effect'}
        className="fixed inset-0 m-auto max-h-[90dvh] w-[92vw] max-w-md overflow-y-auto rounded-xl border bg-card p-5 text-foreground shadow-xl backdrop:bg-black/50"
        onCancel={event => { event.preventDefault(); close(); }}>
        <h2 id={id} className="text-lg font-semibold">{review.title}</h2>
        <p id={id + '-effect'} className="mt-2 text-sm">{review.consequence}</p>
        <dl className="my-4 space-y-2 rounded-md border bg-muted/40 p-3 text-sm">
            {Object.entries(review.details).map(([label, value]) => <div key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="whitespace-pre-wrap break-words font-medium">{value}</dd>
            </div>)}
        </dl>
        <form onSubmit={event => {
            event.preventDefault();
            if (!ref.current?.open || typed !== review.phrase) return;
            close();
            review.onConfirm();
        }}>
            <label className="grid gap-2 text-sm">
                <span>Type <strong>{review.phrase}</strong> to confirm.</span>
                <input className="staff-field w-full" autoComplete="off" spellCheck={false}
                    autoCapitalize="off" value={typed} onChange={event => setTyped(event.target.value)} />
            </label>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
                <Button type="button" variant="outline" onClick={close}>Cancel</Button>
                <Button type="submit" variant="destructive" disabled={typed !== review.phrase}>{review.title}</Button>
            </div>
        </form>
    </dialog>;
}
