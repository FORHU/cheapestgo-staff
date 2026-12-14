export const brandOptions = ['All', 'CheapestGo', 'AirangGo'] as const;
export type StaffBrand = typeof brandOptions[number];
let current: StaffBrand = 'All';
const storageKey = 'staff-brand';

export function restoreStaffBrand(): StaffBrand {
    try {
        const saved = sessionStorage.getItem(storageKey);
        current = brandOptions.find(b => b === saved) ?? 'All';
    } catch { /* Keep the selection in memory if storage is unavailable. */ }
    return current;
}

export function selectStaffBrand(brand: StaffBrand) {
    current = brand;
    try { sessionStorage.setItem(storageKey, brand); } catch { /* In-memory selection still works. */ }
}

export function scopedRead(path: string) {
    if (current === 'All' || !path.startsWith('/admin/')) return path;
    const [base, search] = path.split('?');
    const params = new URLSearchParams(search);
    params.set('brand', current);
    return base + '?' + params;
}
