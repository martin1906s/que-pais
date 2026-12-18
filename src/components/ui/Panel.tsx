import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';

export type PanelTone = 'paper' | 'dark';

export interface PanelProps extends HTMLAttributes<HTMLDivElement> {
  tone?: PanelTone;
  children: ReactNode;
}

const TONE_CLASS: Record<PanelTone, string> = {
  paper: 'paper-doc',
  dark: 'poster-panel',
};

/** Superficie base para tarjetas, diálogos y ventanas. */
export function Panel({ tone = 'dark', className, children, ...rest }: PanelProps) {
  return (
    <div className={cx(TONE_CLASS[tone], className)} {...rest}>
      {children}
    </div>
  );
}
