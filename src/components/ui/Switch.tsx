import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from './cx';
import { uiTick } from './feedback';

export interface SwitchProps {
  label: string;
  /** Explicación corta bajo el nombre. */
  description?: ReactNode;
  icon?: LucideIcon;
  checked: boolean;
  onChange: (checked: boolean) => void;
  className?: string;
}

/** Fila de ajuste con interruptor. Toda la fila es tocable (≥ 56 px de alto). */
export function Switch({ label, description, icon: Icon, checked, onChange, className }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => {
        uiTick();
        onChange(!checked);
      }}
      className={cx(
        'w-full min-h-14 flex items-center gap-3 px-3 py-2 rounded-lg text-left cursor-pointer transition-colors hover:bg-white/5 active:bg-white/10 focus-visible:outline-3 focus-visible:outline-white',
        className,
      )}
    >
      {Icon && <Icon className="w-6 h-6 shrink-0 text-[var(--ec-yellow)]" aria-hidden="true" />}
      <span className="flex-1 min-w-0">
        <span className="block font-bold text-[15px] text-white">{label}</span>
        {description && <span className="block text-[12px] text-white/65 leading-snug">{description}</span>}
      </span>
      <span className="ui-switch" data-on={checked} aria-hidden="true">
        <span className="ui-switch-knob" />
      </span>
    </button>
  );
}
