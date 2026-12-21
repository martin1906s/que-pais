import type { LucideIcon } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';

/**
 * Intención del botón. Describe PARA QUÉ sirve, no su color:
 * el aspecto de cada variante se decide solo aquí.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'info' | 'danger' | 'success' | 'dark';

/** Todos los tamaños cumplen el mínimo táctil de Android (≥ 44 px). */
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Icono de lucide-react. */
  icon?: LucideIcon;
  iconPosition?: 'start' | 'end';
  /** Clase extra para el icono (p. ej. su color). */
  iconClassName?: string;
  /** Etiqueta pequeña tipo sticker en la esquina (p. ej. «¡de una!»). */
  badge?: string;
  fullWidth?: boolean;
  children?: ReactNode;
}

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: 'poster-btn-yellow',
  secondary: 'poster-btn-paper',
  info: 'poster-btn-blue',
  danger: 'poster-btn-red',
  success: 'poster-btn-green',
  dark: 'poster-btn-dark',
};

const SIZE_CLASS: Record<ButtonSize, string> = {
  sm: 'h-11 px-3.5 text-[15px]',
  md: 'h-12 px-4 text-[17px] [@media(max-height:380px)]:h-11',
  lg: 'h-[52px] px-5 text-[24px] [@media(max-height:380px)]:h-12',
};

const ICON_CLASS: Record<ButtonSize, string> = {
  sm: 'w-5 h-5',
  md: 'w-5 h-5',
  lg: 'w-6 h-6',
};

export function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  iconPosition = 'start',
  iconClassName,
  badge,
  fullWidth = false,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const iconEl = Icon ? <Icon className={cx(ICON_CLASS[size], 'shrink-0', iconClassName)} aria-hidden="true" /> : null;

  return (
    <button
      type={type}
      className={cx('poster-btn', VARIANT_CLASS[variant], SIZE_CLASS[size], fullWidth && 'w-full', className)}
      {...rest}
    >
      {iconPosition === 'start' && iconEl}
      {children}
      {iconPosition === 'end' && iconEl}
      {badge && (
        <span className="font-marker normal-case text-[12px] tracking-normal absolute -top-2.5 -right-2 bg-[var(--ec-red)] text-white px-1.5 py-0.5 rounded-sm rotate-6 border-2 border-black pointer-events-none">
          {badge}
        </span>
      )}
    </button>
  );
}
