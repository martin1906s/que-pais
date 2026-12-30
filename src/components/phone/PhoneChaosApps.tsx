import { Flame, Hash, Sparkles, Sun, Zap } from 'lucide-react';
import { useState } from 'react';
import type { EcuadorEventKind } from '../../game/engine/openWorldAttractions';
import { SECRET_CODES } from '../../game/engine/openWorldChaos';
import { Button } from '../ui';
import { PhoneRow, triggerPhoneHaptic } from './phoneShared';

interface PhoneEventsAppProps {
  onSelectEvent?: (event: EcuadorEventKind) => void;
  onClose: () => void;
}

export function PhoneEventsApp({ onSelectEvent, onClose }: PhoneEventsAppProps) {
  const act = (action: () => void) => {
    triggerPhoneHaptic(10);
    action();
    onClose();
  };

  return (
    <div className="space-y-2">
      <PhoneRow
        icon={Sparkles}
        tone="purple"
        title="Carnaval (sin chapa)"
        sub="Espuma y fiesta en las plazas"
        onClick={() => act(() => onSelectEvent?.('carnaval'))}
      />
      <PhoneRow
        icon={Flame}
        tone="orange"
        title="Noche de Año Viejo"
        sub="Quema monigotes en Quito, Guayaquil y Cuenca"
        onClick={() => act(() => onSelectEvent?.('ano_viejo'))}
      />
      <PhoneRow
        icon={Zap}
        tone="yellow"
        title="Apagón nacional (45s)"
        sub="Se va la luz en todo el país"
        onClick={() => act(() => onSelectEvent?.('apagon'))}
      />
      <Button variant="secondary" size="sm" icon={Sun} fullWidth onClick={() => act(() => onSelectEvent?.('none'))}>
        Volver a día normal
      </Button>
    </div>
  );
}

interface PhoneCodesAppProps {
  onSecretCode?: (code: string) => void;
  onClose: () => void;
}

export function PhoneCodesApp({ onSecretCode, onClose }: PhoneCodesAppProps) {
  const [dial, setDial] = useState('');

  const act = (action: () => void) => {
    triggerPhoneHaptic(10);
    action();
    onClose();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="hud-led flex-1 !text-[20px] tracking-widest">{dial || '593_'}</span>
        <button type="button" onClick={() => setDial('')} className="poster-btn poster-btn-paper h-11 px-3 text-[13px]">
          Borrar
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2">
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
            className={`poster-btn h-11 text-[18px] ${k === 'OK' ? 'poster-btn-green' : k === '593' ? 'poster-btn-yellow' : 'poster-btn-paper'}`}
          >
            {k}
          </button>
        ))}
      </div>
      <div className="space-y-2">
        {Object.entries(SECRET_CODES).map(([code, info]) => (
          <PhoneRow
            key={code}
            icon={Hash}
            tone="purple"
            title={info.name}
            meta={code}
            onClick={() => act(() => onSecretCode?.(code))}
          />
        ))}
      </div>
    </div>
  );
}
