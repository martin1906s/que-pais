import type { LucideIcon } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { cx } from './cx';
import { uiTick } from './feedback';

export interface SliderProps {
  label: string;
  description?: ReactNode;
  icon?: LucideIcon;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  /** Cómo mostrar el valor (p. ej. v => `${v.toFixed(1)}×`). */
  format?: (value: number) => string;
  className?: string;
}

/** Deslizador con pulgar grande para el dedo; vibra suavemente en cada paso. */
export function Slider({
  label,
  description,
  icon: Icon,
  min,
  max,
  step,
  value,
  onChange,
  format = (v) => String(v),
  className,
}: SliderProps) {
  const id = useId();
  const fill = `${((value - min) / (max - min)) * 100}%`;

  return (
    <div className={cx('px-3 py-2', className)}>
      <div className="flex items-center gap-3">
        {Icon && <Icon className="w-6 h-6 shrink-0 text-[var(--ec-yellow)]" aria-hidden="true" />}
        <label htmlFor={id} className="flex-1 min-w-0">
          <span className="block font-bold text-[15px] text-white">{label}</span>
          {description && <span className="block text-[12px] text-white/65 leading-snug">{description}</span>}
        </label>
        <span className="font-headline text-[20px] text-[var(--ec-yellow)] tabular-nums shrink-0" aria-hidden="true">
          {format(value)}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={format(value)}
        onChange={(e) => {
          const next = parseFloat(e.target.value);
          if (next !== value) uiTick();
          onChange(next);
        }}
        className="ui-slider mt-1"
        style={{ ['--fill' as string]: fill }}
      />
    </div>
  );
}
