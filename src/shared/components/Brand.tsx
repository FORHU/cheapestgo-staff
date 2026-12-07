import Image from 'next/image';
import mark from './brand-mark.svg';

export function Brand() {
    return (
        <span className="flex items-center gap-2.5">
            <Image src={mark} alt="" width={36} height={36} unoptimized />
            <span className="text-[25px] leading-none tracking-[-0.06em]">
                cheapest<strong className="font-bold text-[#60a5fa]">Go</strong>
            </span>
        </span>
    );
}
