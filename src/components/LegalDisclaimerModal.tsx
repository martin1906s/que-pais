import { LEGAL_NOTICE } from '../game/legal';
import { useRef } from 'react';
import { Button, Panel, useOverlay } from './ui';

interface LegalDisclaimerModalProps {
  open: boolean;
  onAccept: () => void;
}

export function LegalDisclaimerModal({ open, onAccept }: LegalDisclaimerModalProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  // Hay que aceptarlo: «atrás» no lo cierra.
  useOverlay(open, null, rootRef);
  if (!open) return null;

  const articles = [...LEGAL_NOTICE.paragraphs, LEGAL_NOTICE.privacyNote];

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 bg-black/85 safe-hud pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-title"
    >
      <Panel tone="paper" className="relative w-full max-w-3xl max-h-full flex flex-col overflow-hidden">
        <div className="tricolor h-1.5 shrink-0" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>

        {/* Encabezado */}
        <header className="shrink-0 flex items-start justify-between gap-3 px-4 sm:px-6 pt-3 pb-2 border-b-2 border-dashed border-black/25">
          <div className="min-w-0">
            <p className="text-[12px] sm:text-[12px] font-bold uppercase tracking-[0.2em] text-[var(--ec-red)]">
              {LEGAL_NOTICE.kicker}
            </p>
            <h2
              id="legal-title"
              className="font-headline uppercase text-[26px] sm:text-[32px] leading-none mt-0.5 text-[var(--ink)]"
            >
              {LEGAL_NOTICE.title}
            </h2>
            <p className="text-[12px] sm:text-[12px] font-bold uppercase tracking-widest text-stone-600 mt-1">
              {LEGAL_NOTICE.badge}
            </p>
          </div>
        </header>

        {/* Puntos del aviso (desplazable si la pantalla es baja) */}
        <ol className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-2.5 space-y-2 text-[12px] sm:text-[13px] leading-relaxed">
          {articles.map((text, idx) => (
            <li key={idx} className="flex gap-2">
              <span className="font-headline shrink-0 w-[1.4em] text-[var(--ec-blue)] text-[13px] sm:text-[14px] leading-relaxed">
                {idx + 1}.
              </span>
              <span>{text}</span>
            </li>
          ))}
        </ol>

        {/* Aceptación */}
        <footer className="shrink-0 flex items-center justify-end px-4 sm:px-6 py-2.5 border-t-2 border-dashed border-black/25">
          <Button
            variant="primary"
            autoFocus
            onClick={onAccept}
            className="px-6 pointer-events-auto"
          >
            {LEGAL_NOTICE.acceptLabel}
          </Button>
        </footer>
      </Panel>
    </div>
  );
}
