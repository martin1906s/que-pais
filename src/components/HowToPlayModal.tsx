import { Compass, Gamepad2, HelpCircle, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Button, Modal } from './ui';

interface HowToPlayModalProps {
  open: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    icon: Gamepad2,
    badge: 'Paso 1 de 3 · Controles',
    title: 'Muévete y usa tus acciones',
    items: [
      { key: 'Joystick izq.', desc: 'Camina, corre o dirige tu bicicleta en cualquier dirección.' },
      { key: 'USAR / VOZ', desc: 'Interactúa con puntos, aturde rivales, patea el balón o acelera en carreras.' },
      { key: 'SALTAR y PIQUE', desc: 'Salta ondas rojas de jefes y haz sprint rápido para esquivar.' },
      { key: 'FURIA TRICOLOR', desc: 'Cuando se llene la barra amarilla superior, actívala para despejar la zona.' },
    ],
  },
  {
    icon: Compass,
    badge: 'Paso 2 de 3 · Objetivos por nivel',
    title: 'Sigue las guías en pantalla',
    items: [
      { key: 'Píldora superior', desc: 'Siempre te dice en 1 línea qué toca hacer exactamente en ese instante.' },
      { key: 'Flecha amarilla 3D', desc: 'Flota a tus pies y apunta directo al siguiente objetivo, arco o líder.' },
      { key: 'Minimapa circular', desc: 'Punto verde = tú · Punto amarillo = objetivo · Puntos rojos = rivales.' },
      { key: 'Cerrar capítulo', desc: 'Al completar la meta, acércate al líder (diamante dorado) y elige tu decisión.' },
    ],
  },
  {
    icon: Trophy,
    badge: 'Paso 3 de 3 · Modos especiales',
    title: 'Fútbol, carreras, sigilo y tienda',
    items: [
      { key: 'Estadio 2001', desc: 'El balón se pega a tus pies al acercarte; apunta al arco y toca PATEAR.' },
      { key: 'Carreras 1996 / 2019', desc: 'Cruza los arcos en orden, pisa los turbos y esquiva conos/charcos para subir al podio.' },
      { key: 'Sigilo y Ritmo', desc: 'Evita conos rojos de visión y toca justo en la zona verde en los retos de precisión.' },
      { key: 'Tienda de trajes', desc: 'Cada traje tiene vista previa 3D y poderes pasivos (+velocidad, +aguante o +alcance).' },
    ],
  },
];

export function HowToPlayModal({ open, onClose }: HowToPlayModalProps) {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const StepIcon = current.icon;
  const isLast = step === STEPS.length - 1;

  const handleClose = () => {
    setStep(0);
    onClose();
  };

  return (
    <Modal
      open={open}
      title="Cómo jugar"
      icon={HelpCircle}
      meta={`${step + 1}/${STEPS.length}`}
      onClose={handleClose}
      size="lg"
    >
      <div className="p-4 sm:p-5 flex flex-col gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[var(--ec-yellow)]/15 border border-[var(--ec-yellow)]/40 flex items-center justify-center shrink-0">
            <StepIcon className="w-5 h-5 text-[var(--ec-yellow)]" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-widest text-[var(--ec-yellow)]">
              {current.badge}
            </div>
            <h3 className="font-headline text-lg sm:text-xl uppercase tracking-wide leading-tight text-white">
              {current.title}
            </h3>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {current.items.map((item) => (
            <div
              key={item.key}
              className="rounded-lg bg-white/5 border border-white/10 px-3 py-2 flex flex-col gap-0.5"
            >
              <span className="text-xs font-black uppercase tracking-wide text-[var(--ec-yellow)]">
                {item.key}
              </span>
              <span className="text-xs text-white/85 leading-snug">{item.desc}</span>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
          <div className="flex items-center gap-1.5">
            {STEPS.map((s, idx) => (
              <button
                key={s.badge}
                type="button"
                onClick={() => setStep(idx)}
                aria-label={`Ir al paso ${idx + 1}`}
                className={`h-2 rounded-full transition-all ${
                  idx === step ? 'w-6 bg-[var(--ec-yellow)]' : 'w-2 bg-white/25 hover:bg-white/45'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <Button variant="dark" size="sm" onClick={() => setStep((s) => s - 1)}>
                Anterior
              </Button>
            )}
            {isLast ? (
              <Button variant="primary" size="sm" onClick={handleClose}>
                ¡Entendido, a jugar!
              </Button>
            ) : (
              <Button variant="primary" size="sm" onClick={() => setStep((s) => s + 1)}>
                Siguiente
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
