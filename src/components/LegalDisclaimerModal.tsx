import { ShieldCheck } from 'lucide-react';
import { LEGAL_NOTICE } from '../game/legal';

interface LegalDisclaimerModalProps {
  open: boolean;
  onAccept: () => void;
}

export function LegalDisclaimerModal({ open, onAccept }: LegalDisclaimerModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={LEGAL_NOTICE.title}
    >
      <div className="game-panel w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6">
        <div className="flex items-center gap-2 text-amber-400 text-[11px] font-bold tracking-widest uppercase">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>{LEGAL_NOTICE.badge}</span>
        </div>
        <h2 className="font-game text-xl sm:text-2xl font-black text-white mt-1">
          {LEGAL_NOTICE.title}
        </h2>

        <div className="mt-3 space-y-2.5 text-xs sm:text-sm text-slate-200 leading-relaxed">
          {LEGAL_NOTICE.paragraphs.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
          <p className="text-emerald-300/95 font-medium pt-1 border-t border-white/10">
            {LEGAL_NOTICE.privacyNote}
          </p>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onAccept}
            className="game-btn game-btn-gold px-6 py-2.5 text-sm uppercase tracking-wider"
          >
            {LEGAL_NOTICE.acceptLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
