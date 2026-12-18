import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/shared/lib/utils';

const buttonVariants = cva(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-[background-color,border-color,box-shadow,transform,filter,color] duration-150 active:translate-y-px focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/30 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
    {
        variants: {
            variant: {
                default:     'bg-primary bg-linear-to-b from-white/16 to-white/0 text-primary-foreground shadow-[0_1px_2px_rgb(15_23_42/0.14),0_6px_16px_-6px_color-mix(in_srgb,var(--primary)_70%,transparent),inset_0_1px_0_rgb(255_255_255/0.22)] hover:brightness-110 hover:shadow-[0_1px_2px_rgb(15_23_42/0.14),0_10px_22px_-8px_color-mix(in_srgb,var(--primary)_80%,transparent),inset_0_1px_0_rgb(255_255_255/0.25)]',
                destructive: 'bg-destructive bg-linear-to-b from-white/14 to-white/0 text-destructive-foreground shadow-[0_1px_2px_rgb(15_23_42/0.14),0_6px_16px_-6px_color-mix(in_srgb,var(--destructive)_65%,transparent),inset_0_1px_0_rgb(255_255_255/0.2)] hover:brightness-110',
                outline:     'border border-input bg-[var(--glass-field)] text-foreground shadow-[var(--glass-highlight),0_1px_2px_rgb(15_23_42/0.06)] backdrop-blur-md hover:border-primary/40 hover:bg-secondary/70 hover:text-secondary-foreground',
                secondary:   'border border-primary/15 bg-secondary/80 text-secondary-foreground backdrop-blur-md hover:border-primary/30 hover:bg-secondary',
                ghost:       'hover:bg-[color-mix(in_srgb,var(--primary)_9%,transparent)] hover:text-foreground',
                link:        'text-primary underline decoration-primary/35 underline-offset-4 hover:decoration-primary',
            },
            size: {
                default: 'min-h-10 px-4 py-2',
                sm:      'min-h-8 rounded-md px-3 text-xs',
                lg:      'min-h-11 px-6',
                icon:    'size-9',
            },
        },
        defaultVariants: { variant: 'default', size: 'default' },
    },
);

export interface ButtonProps
    extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
    asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className, variant, size, asChild = false, ...props }, ref) => {
        const Comp = asChild ? Slot : 'button';
        return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
    },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
