import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';

import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary text-primary-foreground',
        secondary: 'border-border bg-secondary text-secondary-foreground',
        outline: 'border-border bg-card text-foreground',
        destructive: 'border-[#E8BCB3] bg-[#F6DDD8] text-[#7A1E15]',
        success: 'border-[#B8DEC4] bg-[#DCEEE2] text-[#14472A]',
        warning: 'border-[#E6CE97] bg-[#F5E6C4] text-[#664506]',
        danger: 'border-[#E8BCB3] bg-[#F6DDD8] text-[#7A1E15]',
        info: 'border-[#D7C4EF] bg-[#EFE6F8] text-[#4B1370]',
        neutral: 'border-[#DDD7CA] bg-[#EFECE4] text-[#45414F]',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps): React.JSX.Element {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}
