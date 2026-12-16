import Image from 'next/image';
import type { StaffBrand } from '@/shared/lib/brandScope';
import cheapestLight from './brand/cheapestgo-wordmark-light.png';
import cheapestDark from './brand/cheapestgo-wordmark-dark.png';
import airangLight from './brand/airanggo-wordmark-light.png';
import airangDark from './brand/airanggo-wordmark-dark.png';

export function Brand({ brand = 'CheapestGo' }: { brand?: Exclude<StaffBrand, 'All'> }) {
    const [light, dark] = brand === 'AirangGo' ? [airangLight, airangDark] : [cheapestLight, cheapestDark];
    return (
        <span className="block min-w-0">
            <Image src={light} alt={brand} sizes="166px" className="staff-logo-light h-[30px] w-auto object-contain" />
            <Image src={dark} alt={brand} sizes="166px" className="staff-logo-dark h-[30px] w-auto object-contain" />
        </span>
    );
}
