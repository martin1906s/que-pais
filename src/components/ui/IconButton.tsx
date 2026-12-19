import type { LucideIcon } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';
import { cx } from './cx';

export type IconButtonVariant = 'dark' | 'primary' | 'danger';

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: LucideIcon;
  /** Texto accesible obligatorio (lector de pantalla y tooltip). */
  label: string;
  variant?: IconButtonVariant;
  /** Para botones que se encienden/apagan (música, narración…). */
  active?: boolean;
  /** Variante a usar cuando `active` es true. */
  activeVariant?: IconButtonVariant;
  /** Clase extra para el icono (p. ej. su color). */
  iconClassName?: string;
}

const VARIANT_CLASS: Record<IconButtonVariant, string> = {
  dark: 'poster-btn-dark',
  primary: 'poster-btn-yellow',
  danger: 'poster-btn-red',
};

/** Botón cuadrado de solo icono, 44 × 44 px (mínimo táctil en Android). */
export function IconButton({
  icon: Icon,
  label,
  variant = 'dark',
  active,
  activeVariant = 'primary',
  iconClassName,
  className,
  type = 'button',
  ...rest
}: IconButtonProps) {
  const current = active ? activeVariant : variant;
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      aria-pressed={active === undefined ? undefined : active}
      className={cx('poster-btn w-11 h-11 p-0', VARIANT_CLASS[current], className)}
      {...rest}
    >
      <Icon className={cx('w-5 h-5', iconClassName)} aria-hidden="true" />
    </button>
  );
}
