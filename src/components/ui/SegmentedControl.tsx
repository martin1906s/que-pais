import { cx } from './cx';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  /** Nombre del grupo para lectores de pantalla (p. ej. «Dificultad»). */
  label: string;
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/** Selector de una opción entre varias, en fila (dificultad, calidad…). */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx('poster-panel flex items-center gap-1 p-1', className)}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={cx(
              'flex-1 min-h-10 [@media(max-height:380px)]:min-h-9 px-1 py-1 leading-[1.05] rounded-md font-headline uppercase tracking-wide text-[15px] cursor-pointer transition-colors',
              active ? 'bg-[var(--ec-yellow)] text-[var(--ink)]' : 'text-white/80 hover:text-white',
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
