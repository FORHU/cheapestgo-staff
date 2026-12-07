'use client';

import { useState } from 'react';

import { ApiError } from '@/shared/lib/http';
import { Button } from '@/shared/components/ui/button';
import { useCreateDestination } from '@/features/destinations/hooks/queries';

const FIELD =
    'h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

const EMPTY = { city: '', country: '', imageUrl: '', averagePrice: '' };

type Errors = Partial<Record<keyof typeof EMPTY, string>>;

/**
 * Validated here as well as server-side, not instead of it.
 *
 * The service requires city and country and answers 400 without them; these checks only save a
 * round trip and put the message next to the field. `image_url` and `average_price` are
 * accepted by the service without inspection beyond their type, so an unusable URL or a
 * negative price would be stored — which is the one place this form is the only guard.
 */
function validate(form: typeof EMPTY): Errors {
    const errors: Errors = {};

    if (!form.city.trim()) errors.city = 'City is required.';
    if (!form.country.trim()) errors.country = 'Country is required.';

    if (form.imageUrl.trim()) {
        try {
            const url = new URL(form.imageUrl.trim());
            if (url.protocol !== 'http:' && url.protocol !== 'https:') {
                errors.imageUrl = 'Must be an http or https address.';
            }
        } catch {
            errors.imageUrl = 'Not a valid web address.';
        }
    }

    if (form.averagePrice.trim()) {
        const n = Number(form.averagePrice);
        if (!Number.isFinite(n)) errors.averagePrice = 'Must be a number.';
        else if (n < 0) errors.averagePrice = 'Cannot be negative.';
    }

    return errors;
}

export function AddDestinationForm({
    onCreated, onCancel,
}: {
    /** Called only after the server confirms the row. The page reports success, not the form. */
    onCreated: (city: string) => void;
    onCancel: () => void;
}) {
    const [form, setForm] = useState(EMPTY);
    const [errors, setErrors] = useState<Errors>({});
    const create = useCreateDestination();

    const set = (key: keyof typeof EMPTY) => (value: string) => {
        setForm(f => ({ ...f, [key]: value }));
        // The message for this field goes as soon as it is being corrected; the others stay.
        setErrors(e => (e[key] ? { ...e, [key]: undefined } : e));
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        const found = validate(form);
        setErrors(found);
        if (Object.values(found).some(Boolean)) return;

        create.mutate(
            {
                city: form.city.trim(),
                country: form.country.trim(),
                image_url: form.imageUrl.trim() || null,
                // A number or null, never a numeric string — the service would discard a string.
                average_price: form.averagePrice.trim() ? Number(form.averagePrice) : null,
            },
            {
                // Reset and close on success only, so a failed submit keeps what was typed.
                onSuccess: () => {
                    const created = form.city.trim();
                    setForm(EMPTY);
                    setErrors({});
                    onCreated(created);
                },
            },
        );
    };

    const refused = create.error instanceof ApiError
        && (create.error.status === 401 || create.error.status === 403);

    return (
        <form onSubmit={submit} className="space-y-4 rounded-lg border p-6">
            <header className="space-y-1">
                <h2 className="text-sm font-semibold">Add a destination</h2>
                <p className="text-xs text-muted-foreground">
                    It appears on the landing pages as soon as it is created — there is no draft state.
                </p>
            </header>

            <div className="grid gap-4 sm:grid-cols-2">
                <Field id="city" label="City" required value={form.city} onChange={set('city')} error={errors.city} />
                <Field id="country" label="Country" required value={form.country} onChange={set('country')} error={errors.country} />
                <Field id="imageUrl" label="Image URL" placeholder="https://…" value={form.imageUrl}
                       onChange={set('imageUrl')} error={errors.imageUrl} />
                <Field id="averagePrice" label="Average price" type="number" placeholder="299" value={form.averagePrice}
                       onChange={set('averagePrice')} error={errors.averagePrice} />
            </div>

            {create.isError && (
                <p className="text-sm text-destructive" role="alert">
                    {refused
                        ? 'This account may not create destinations — the API refused the request.'
                        : create.error instanceof ApiError
                            ? create.error.message
                            : 'The destination could not be created.'}
                </p>
            )}

            <div className="flex items-center gap-2">
                <Button type="submit" size="sm" disabled={create.isPending}>
                    {create.isPending ? 'Creating…' : 'Create destination'}
                </Button>
                <Button type="button" size="sm" variant="ghost" disabled={create.isPending} onClick={onCancel}>
                    Cancel
                </Button>
            </div>
        </form>
    );
}

function Field({
    id, label, value, onChange, error, required, type = 'text', placeholder,
}: {
    id: string;
    label: string;
    value: string;
    onChange: (v: string) => void;
    error?: string;
    required?: boolean;
    type?: string;
    placeholder?: string;
}) {
    return (
        <div className="space-y-1.5">
            <label htmlFor={id} className="text-sm font-medium">
                {label}{required && <span className="ml-1 text-muted-foreground">*</span>}
            </label>
            <input
                id={id}
                type={type}
                value={value}
                placeholder={placeholder}
                onChange={e => onChange(e.target.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-error` : undefined}
                min={type === 'number' ? 0 : undefined}
                step={type === 'number' ? '0.01' : undefined}
                className={FIELD}
            />
            {error && <p id={`${id}-error`} className="text-xs text-destructive">{error}</p>}
        </div>
    );
}
