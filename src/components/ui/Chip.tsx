import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';

export type ChipTone = 'dark' | 'accent' | 'paper';

export interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: ChipTone;
  children: ReactNode;
}

const TONE_CLASS: Record<ChipTone, string> = {
  dark: 'poster-panel',
  accent: 'bg-[var(--ec-red)] text-white border-2 border-black',
  paper: 'bg-[var(--paper)] text-[var(--ink)] border-2 border-black',
};

/** Etiqueta informativa no pulsable (año, capítulo, progreso…). */
export function Chip({ tone = 'dark', className, children, ...rest }: ChipProps) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-2 h-8 px-3 rounded-md text-[13px] font-bold min-w-0',
        TONE_CLASS[tone],
        className,
      )}
      {...rest}
    >
      {children}
    </span>
  );
}
