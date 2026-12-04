'use client';

import { useEffect, useRef, useState } from 'react';
import { uploadAgentAttachment } from '@/features/support/api/desk.api';

export const MAX_FILES = 5;
const MAX_BYTES = 10 * 1024 * 1024;

type UploadState =
    | { status: 'uploading'; percent: number }
    | { status: 'failed'; message: string }
    | { status: 'ready'; id: string };

interface DraftFile {
    key: number;
    file: File;
    upload: UploadState;
}

export function useReplyAttachments(conversationId: string) {
    const [files, setFiles] = useState<DraftFile[]>([]);
    const [selectionError, setSelectionError] = useState('');
    const nextKey = useRef(0);
    const pending = useRef(new Map<number, AbortController>());

    useEffect(() => {
        const uploads = pending.current;
        return () => { for (const controller of uploads.values()) controller.abort(); };
    }, []);

    async function upload(key: number, file: File) {
        if (pending.current.has(key)) return;
        const controller = new AbortController();
        pending.current.set(key, controller);
        function update(upload: UploadState) {
            if (!controller.signal.aborted) {
                setFiles(current => current.map(item => item.key === key ? { ...item, upload } : item));
            }
        }
        update({ status: 'uploading', percent: 0 });
        try {
            const id = await uploadAgentAttachment(conversationId, file, controller.signal,
                percent => update({ status: 'uploading', percent }));
            update({ status: 'ready', id });
        } catch (error) {
            update({ status: 'failed', message: error instanceof Error ? error.message : 'Upload failed. Try again.' });
        } finally {
            pending.current.delete(key);
        }
    }

    function add(selection: File[]) {
        if (selection.length === 0) return;
        if (selection.length + files.length > MAX_FILES) {
            setSelectionError(`A reply can include up to ${MAX_FILES} files. Select fewer files.`);
            return;
        }
        const invalid = selection.find(file => file.size === 0 || file.size > MAX_BYTES);
        if (invalid) {
            setSelectionError(invalid.size === 0 ? `${invalid.name} is empty.` : `${invalid.name} exceeds 10 MB.`);
            return;
        }
        setSelectionError('');
        const added = selection.map((file): DraftFile => ({
            key: nextKey.current++, file, upload: { status: 'uploading', percent: 0 },
        }));
        setFiles(current => [...current, ...added]);
        for (const { key, file } of added) void upload(key, file);
    }

    function remove(key: number) {
        pending.current.get(key)?.abort();
        setFiles(current => current.filter(item => item.key !== key));
        setSelectionError('');
    }

    function clear() {
        setFiles([]);
        setSelectionError('');
    }

    return { files, selectionError, add, retry: upload, remove, clear };
}
