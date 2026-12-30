import { Flame, Sparkles, Zap } from 'lucide-react';
import { useState } from 'react';
import type { EcuadorEventKind } from '../../game/engine/openWorldAttractions';
import { SECRET_CODES } from '../../game/engine/openWorldChaos';
import { triggerPhoneHaptic } from './phoneShared';

interface PhoneEventsAppProps {
  onSelectEvent?: (event: EcuadorEventKind) => void;
  onClose: () => void;
}

export function PhoneEventsApp({ onSelectEvent, onClose }: PhoneEventsAppProps) {
  const select = (ev: EcuadorEventKind) => {
    onSelectEvent?.(ev);
    onClose();
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => select('carnaval')}
        className="w-full text-left px-3 py-2.5 rounded-xl bg-purple-500/20 border border-purple-400/40 hover:bg-purple-500/30 transition"
      >
        <div className="text-xs font-bold text-purple-200 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" /> Carnaval (Sin Chapa)
        </div>
        <div className="text-[10.5px] text-white/75 mt-0.5">Espuma y fiesta en las plazas</div>
      </button>
      <button
        type="button"
        onClick={() => select('ano_viejo')}
        className="w-full text-left px-3 py-2.5 rounded-xl bg-orange-500/20 border border-orange-400/40 hover:bg-orange-500/30 transition"
      >
        <div className="text-xs font-bold text-orange-200 flex items-center gap-1.5">
          <Flame className="w-3.5 h-3.5" /> Noche de Año Viejo
        </div>
        <div className="text-[10.5px] text-white/75 mt-0.5">Quema monigotes en Quito, Guayaquil y Cuenca</div>
      </button>
      <button
        type="button"
        onClick={() => select('apagon')}
        className="w-full text-left px-3 py-2.5 rounded-xl bg-slate-700/45 border border-amber-400/40 hover:bg-slate-700/65 transition"
      >
        <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
          <Zap className="w-3.5 h-3.5" /> Apagón Nacional (45s)
        </div>
        <div className="text-[10.5px] text-white/75 mt-0.5">Se va la luz en todo el país</div>
      </button>
      <button
        type="button"
        onClick={() => select('none')}
        className="w-full text-center px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold transition"
      >
        Volver a día normal
      </button>
    </div>
  );
}

interface PhoneCodesAppProps {
  onSecretCode?: (code: string) => void;
  onClose: () => void;
}

export function PhoneCodesApp({ onSecretCode, onClose }: PhoneCodesAppProps) {
  const [dial, setDial] = useState('');

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-black/55 border border-white/15 font-mono-num text-base font-black tracking-widest text-amber-300">
        <span>{dial || '593_'}</span>
        <button
          type="button"
          onClick={() => setDial('')}
          className="text-[11px] text-white/65 hover:text-white font-sans font-bold"
        >
          Borrar
        </button>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '593', '0', 'OK'].map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              triggerPhoneHaptic(8);
              if (k === 'OK') {
                if (dial) {
                  onSecretCode?.(dial);
                  setDial('');
                  onClose();
                }
              } else if (k === '593') {
                setDial('593');
              } else if (dial.length < 6) {
                setDial((prev) => prev + k);
              }
            }}
            className={`py-2 rounded-xl text-xs font-black border active:scale-95 transition ${
              k === 'OK'
                ? 'bg-emerald-500/30 border-emerald-400 text-emerald-100'
                : 'bg-white/10 border-white/15 hover:bg-white/20 text-white'
            }`}
          >
            {k}
          </button>
        ))}
      </div>
      <div className="space-y-1.5 pt-1">
        {Object.entries(SECRET_CODES).map(([code, info]) => (
          <button
            key={code}
            type="button"
            onClick={() => {
              triggerPhoneHaptic(12);
              onSecretCode?.(code);
              onClose();
            }}
            className="w-full text-left px-2.5 py-2 rounded-xl bg-white/[0.06] border border-white/10 hover:bg-white/15 flex items-center justify-between text-[11px] transition"
          >
            <span className="font-bold text-white">{info.name}</span>
            <span className="font-mono-num text-amber-300 font-black">{code}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
