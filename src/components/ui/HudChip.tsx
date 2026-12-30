import type { LucideIcon } from 'lucide-react';
import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';

export interface HudChipProps extends HTMLAttributes<HTMLElement> {
  /** Icono en el cuadrito de color de la izquierda. Sin icono, la etiqueta queda lisa. */
  icon?: LucideIcon;
  /** Color de acento: fondo del icono, valores y barras. */
  accent?: string;
  /** Fondo rojo para avisos (relajo, grabando, en vivo). */
  alert?: boolean;
  /** Late suavemente para llamar la atención. */
  pulse?: boolean;
  /** Con onClick se dibuja como botón. */
  onClick?: () => void;
  children: ReactNode;
}

/**
 * Etiqueta del HUD con estética de cartel: fondo tinta, borde negro y sombra dura.
 * Dentro van textos, <HudChip.Value>, <HudChip.Sep> o una barra `.hud-meter`.
 */
export function HudChip({ icon: Icon, accent, alert, pulse, onClick, className, style, children, ...rest }: HudChipProps) {
  const cls = cx('hud-chip', !Icon && 'is-plain', alert && 'is-alert', pulse && 'is-pulse', className);
  const css = { ...(accent ? { '--chip-accent': accent } : null), ...style } as CSSProperties;
  const body = (
    <>
      {Icon && (
        <span className="hud-chip-icon" aria-hidden="true">
          <Icon />
        </span>
      )}
      {children}
    </>
  );
  if (onClick) {
    return (
      <button type="button" className={cx(cls, 'pointer-events-auto')} style={css} onClick={onClick} {...rest}>
        {body}
      </button>
    );
  }
  return (
    <div className={cls} style={css} {...rest}>
      {body}
    </div>
  );
}

/** Número destacado en tipografía de cartel y color de acento. */
HudChip.Value = function HudChipValue({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx('hud-chip-value font-mono-num', className)}>{children}</span>;
};

/** Separador vertical entre datos. */
HudChip.Sep = function HudChipSep() {
  return <span className="hud-chip-sep" aria-hidden="true" />;
};

/** Barra de progreso de 0 a 1 en el color de acento. */
HudChip.Meter = function HudChipMeter({ value }: { value: number }) {
  return (
    <span className="hud-meter" aria-hidden="true">
      <span style={{ transform: `scaleX(${Math.max(0.02, Math.min(1, value))})` }} />
    </span>
  );
};
