'use client';

import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { Button } from '@/shared/components/ui/button';
import { useTypedConfirmation } from '@/shared/components/TypedConfirmation';
import { ApiError, http } from '@/shared/lib/http';
import type { Destination } from '../types';

const failure = (e: unknown) => (e instanceof ApiError ? e.message : 'The request did not complete. Try again.');

/**
 * Edit or remove one destination. Every row is live on the landing pages, so a change shows to
 * travellers at once, and a removal asks for the city to be typed.
 */
export function DestinationActions({ destination }: { destination: Destination }) {
    const client = useQueryClient();
    const [editing, setEditing] = useState(false);
    const [city, setCity] = useState(destination.city);
    const [country, setCountry] = useState(destination.country);
    const [image, setImage] = useState(destination.image_url ?? '');
    const [price, setPrice] = useState(destination.average_price == null ? '' : String(destination.average_price));
    const { confirm, dialog } = useTypedConfirmation();
    const refresh = () => client.invalidateQueries({ queryKey: ['destinations'] });
    const save = useMutation({
        mutationFn: () => http.post('/admin/destinations', { action: 'update', id: destination.id, city: city.trim(), country: country.trim(),
            image_url: image.trim() || null, average_price: price === '' ? null : Number(price) }),
        onSuccess: async () => { setEditing(false); await refresh(); },
    });
    const remove = useMutation({
        mutationFn: () => http.post('/admin/destinations', { action: 'delete', id: destination.id }),
        onSuccess: refresh,
    });
    const error = save.error ?? remove.error;
    if (!editing) return (
        <span className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setEditing(true)}>Edit</Button>
            <Button size="sm" variant="ghost" disabled={remove.isPending} onClick={() => confirm({
                title: 'Remove destination', phrase: destination.city,
                consequence: 'It disappears from the landing pages straight away.',
                details: { City: destination.city, Country: destination.country }, onConfirm: () => remove.mutate(),
            })}>Remove</Button>
            {error && <span role="alert" className="text-xs text-destructive">{failure(error)}</span>}
            {dialog}
        </span>
    );
    return (
        <form aria-label={`Edit ${destination.city}`} className="grid gap-2 sm:grid-cols-2" onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate(); }}>
            <label className="text-xs">City<input className="staff-field block w-full" required value={city} onChange={e => setCity(e.target.value)} /></label>
            <label className="text-xs">Country<input className="staff-field block w-full" required value={country} onChange={e => setCountry(e.target.value)} /></label>
            <label className="text-xs">Image address<input className="staff-field block w-full" type="url" value={image} onChange={e => setImage(e.target.value)} /></label>
            <label className="text-xs">Average price<input className="staff-field block w-full" type="number" min={0} step={0.01} value={price} onChange={e => setPrice(e.target.value)} /></label>
            {save.isError && <p role="alert" className="text-xs text-destructive sm:col-span-2">{failure(save.error)}</p>}
            <span className="flex gap-2 sm:col-span-2">
                <Button size="sm" type="submit" disabled={save.isPending}>Save</Button>
                <Button size="sm" type="button" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
            </span>
        </form>
    );
}
