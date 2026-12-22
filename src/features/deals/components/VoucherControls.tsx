'use client';

import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { Button } from '@/shared/components/ui/button';
import { useTypedConfirmation } from '@/shared/components/TypedConfirmation';
import { ApiError, http } from '@/shared/lib/http';
import type { Voucher } from '../types';

const failure = (e: unknown) => (e instanceof ApiError ? e.message : 'The request did not complete. Try again.');

function useRefreshDeals() {
    const client = useQueryClient();
    return () => client.invalidateQueries({ queryKey: ['deals'] });
}

/** A new promo code. It is saved switched off, so a typo is never redeemable. */
export function NewVoucherForm() {
    const refresh = useRefreshDeals();
    const [code, setCode] = useState('');
    const [description, setDescription] = useState('');
    const [type, setType] = useState<'percent' | 'fixed'>('percent');
    const [value, setValue] = useState('');
    const [minimum, setMinimum] = useState('');
    const [limit, setLimit] = useState('');
    const [until, setUntil] = useState('');
    const create = useMutation({
        mutationFn: () => http.post<Voucher>('/admin/vouchers', {
            code: code.trim(), description: description.trim(), discountType: type, discountValue: Number(value),
            minBookingAmount: minimum ? Number(minimum) : null, usageLimit: limit ? Number(limit) : null,
            validUntil: new Date(until).toISOString(),
        }),
        onSuccess: async () => {
            setCode(''); setDescription(''); setValue(''); setMinimum(''); setLimit(''); setUntil('');
            await refresh();
        },
    });
    return (
        <form aria-label="New promo code" className="space-y-3 rounded-lg border p-4" onSubmit={(e: FormEvent) => { e.preventDefault(); create.mutate(); }}>
            <h3 className="font-semibold">New promo code</h3>
            <fieldset disabled={create.isPending} className="grid gap-3 sm:grid-cols-4">
                <label className="text-sm">Code
                    <input className="staff-field block w-full uppercase" required pattern="[A-Za-z0-9_-]{3,32}" value={code} onChange={e => setCode(e.target.value)} />
                </label>
                <label className="text-sm">Discount type
                    <select className="staff-field block w-full" value={type} onChange={e => setType(e.target.value as 'percent' | 'fixed')}>
                        <option value="percent">Percent</option><option value="fixed">Fixed amount</option>
                    </select>
                </label>
                <label className="text-sm">Discount
                    <input className="staff-field block w-full" required type="number" min={0.01} max={type === 'percent' ? 100 : undefined} step={0.01} value={value} onChange={e => setValue(e.target.value)} />
                </label>
                <label className="text-sm">Valid until
                    <input className="staff-field block w-full" required type="date" value={until} onChange={e => setUntil(e.target.value)} />
                </label>
                <label className="text-sm">Minimum booking
                    <input className="staff-field block w-full" type="number" min={0.01} step={0.01} value={minimum} onChange={e => setMinimum(e.target.value)} />
                </label>
                <label className="text-sm">Usage limit
                    <input className="staff-field block w-full" type="number" min={1} step={1} value={limit} onChange={e => setLimit(e.target.value)} />
                </label>
                <label className="text-sm sm:col-span-2">Description
                    <input className="staff-field block w-full" maxLength={300} value={description} onChange={e => setDescription(e.target.value)} />
                </label>
            </fieldset>
            {create.isError && <p role="alert" className="text-sm text-destructive">{failure(create.error)}</p>}
            {create.isSuccess && <p role="status" className="text-sm">Code saved, switched off. Switch it on from the list.</p>}
            <Button size="sm" type="submit">Save code</Button>
        </form>
    );
}

/** On/off and delete for one code. Switching on asks for the code to be typed. */
export function VoucherActions({ voucher }: { voucher: Voucher }) {
    const refresh = useRefreshDeals();
    const { confirm, dialog } = useTypedConfirmation();
    const toggle = useMutation({
        mutationFn: (active: boolean) => http.patch(`/admin/vouchers/${voucher.id}`, { active }),
        onSuccess: refresh,
    });
    const remove = useMutation({
        mutationFn: () => http.delete(`/admin/vouchers/${voucher.id}`),
        onSuccess: refresh,
    });
    const error = toggle.error ?? remove.error;
    return (
        <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant={voucher.active ? 'default' : 'outline'} role="switch" aria-checked={!!voucher.active}
                aria-label={`${voucher.code} promo code`} disabled={toggle.isPending}
                onClick={() => voucher.active ? toggle.mutate(false) : confirm({
                    title: 'Switch on code', phrase: voucher.code,
                    consequence: 'Travellers can redeem this code at checkout straight away.',
                    details: { Code: voucher.code, Description: voucher.description || '—' },
                    onConfirm: () => toggle.mutate(true),
                })}>{voucher.active ? 'On' : 'Off'}</Button>
            {(voucher.times_used ?? 0) === 0 && (
                <Button size="sm" variant="ghost" disabled={remove.isPending} onClick={() => confirm({
                    title: 'Delete code', phrase: voucher.code, consequence: 'The code is removed. Nobody has used it.',
                    details: { Code: voucher.code }, onConfirm: () => remove.mutate(),
                })}>Delete</Button>
            )}
            {error && <p role="alert" className="text-xs text-destructive">{failure(error)}</p>}
            {dialog}
        </div>
    );
}
