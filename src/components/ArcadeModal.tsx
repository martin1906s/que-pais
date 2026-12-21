import { Flag, Gamepad2, Info, Palette, Trophy, Users, Volleyball } from 'lucide-react';
import type { SaveProgress } from '../game/types';
import { Button, Modal } from './ui';

const KART_COLORS = [
  { hex: '#dc2626', label: 'Rojo Quito' },
  { hex: '#1d4ed8', label: 'Azul Tricolor' },
  { hex: '#eab308', label: 'Oro Andino' },
  { hex: '#16a34a', label: 'Verde Selva' },
  { hex: '#ec4899', label: 'Fucsia Chulla' },
  { hex: '#18181b', label: 'Negro Carbón' },
];

const TEAM_PRESETS = ['Los de la Marín', 'Barrio Centenario', 'Chullas FC'];

interface ArcadeModalProps {
  open: boolean;
  save: SaveProgress;
  onUpdateSave: (patch: Partial<SaveProgress>) => void;
  onStartEcuavoley: () => void;
  onStartCoches: () => void;
  onClose: () => void;
}

export function ArcadeModal({
  open,
  save,
  onUpdateSave,
  onStartEcuavoley,
  onStartCoches,
  onClose,
}: ArcadeModalProps) {
  const bumpKartNumber = (delta: number) => {
    const next = ((save.kartNumber - 1 + delta + 99) % 99) + 1;
    onUpdateSave({ kartNumber: next });
  };

  return (
    <Modal open={open} onClose={onClose} title="Feria Arcade" icon={Gamepad2} size="lg">
      <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* B1.1 — Ecuavóley 3D */}
        <div className="rounded-xl border-2 border-white/15 bg-gradient-to-br from-amber-500/15 via-slate-900/80 to-blue-900/40 p-3.5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/40">
                <Volleyball className="w-3.5 h-3.5" />
                Deporte Nacional
              </span>
              <span className="text-[11px] font-mono-num text-emerald-300 font-bold">+120 Platica</span>
            </div>
            <h3 className="font-headline uppercase text-xl text-white mt-2">Ecuavóley 3D</h3>
            <p className="text-xs text-white/75 mt-1 leading-relaxed">
              Partido oficial 3 vs 3 a 12 puntos con Cambio de saque, máximo 3 toques y red alta de 2,85 m.
            </p>

            {/* 4.2 — Nombre de equipo personalizable */}
            <div className="mt-2.5 rounded-lg bg-black/45 border border-amber-400/25 p-2 space-y-1.5">
              <label className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                <Users className="w-3 h-3" /> Nombre de tu equipo
              </label>
              <input
                type="text"
                maxLength={18}
                value={save.ecuavoleyTeamName}
                onChange={(e) => onUpdateSave({ ecuavoleyTeamName: e.target.value })}
                placeholder="Ej. Los del Barrio"
                className="w-full rounded-md bg-slate-900/90 border border-white/20 px-2 py-1 text-xs font-bold text-white placeholder:text-white/40 focus:outline-none focus:border-amber-400"
              />
              <div className="flex flex-wrap gap-1">
                {TEAM_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onUpdateSave({ ecuavoleyTeamName: preset })}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border transition cursor-pointer ${
                      save.ecuavoleyTeamName === preset
                        ? 'bg-amber-400/25 border-amber-300 text-amber-200'
                        : 'bg-white/5 border-white/15 text-white/75 hover:bg-white/15'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Instrucciones claras */}
            <div className="mt-2 rounded-lg bg-black/40 border border-white/10 p-2 space-y-1">
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                <Info className="w-3 h-3" /> Cómo se juega
              </div>
              <ul className="text-[11px] text-white/85 space-y-0.5 leading-snug">
                <li>• <strong>3 vs 3 real:</strong> tu Servidor y Volador también reciben, te alzan y rematan.</li>
                <li>• <strong>ALZAR:</strong> da una asistencia alta a tu compañero.</li>
                <li>• <strong>COLOCAR / GANCHO:</strong> cruza la bola al campo rival (máx. 3 toques).</li>
                <li>• <strong>Puntaje oficial:</strong> solo quien saca anota punto (<strong>¡Cambio!</strong>). Set a <strong>12 pts</strong>.</li>
              </ul>
            </div>

            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-200/90">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              Victorias: <strong className="font-mono-num">{save.ecuavoleyWins}</strong>
            </div>
          </div>
          <Button
            variant="primary"
            fullWidth
            onClick={() => {
              onClose();
              onStartEcuavoley();
            }}
          >
            Jugar Ecuavóley
          </Button>
        </div>

        {/* B1.2 — Carrera de Coches de Madera */}
        <div className="rounded-xl border-2 border-white/15 bg-gradient-to-br from-rose-500/15 via-slate-900/80 to-amber-900/35 p-3.5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-400/40">
                <Flag className="w-3.5 h-3.5" />
                Fiestas de Quito
              </span>
              <span className="text-[11px] font-mono-num text-emerald-300 font-bold">Hasta +140 Platica</span>
            </div>
            <h3 className="font-headline uppercase text-xl text-white mt-2">Coches de Madera</h3>
            <p className="text-xs text-white/75 mt-1 leading-relaxed">
              Circuito urbano por las calles coloniales de Quito a 2 vueltas contra 3 pilotos en coches de madera.
            </p>

            {/* 4.1 — Pintura y dorsal del coche de madera */}
            <div className="mt-2.5 rounded-lg bg-black/45 border border-rose-400/25 p-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-rose-300">
                  <Palette className="w-3 h-3" /> Personaliza tu coche
                </span>
                <div className="inline-flex items-center gap-1 bg-slate-900/90 border border-white/20 rounded-md px-1 py-0.5">
                  <button
                    type="button"
                    onClick={() => bumpKartNumber(-1)}
                    aria-label="Restar número"
                    className="w-5 h-5 rounded bg-white/10 hover:bg-white/20 text-white text-xs font-bold leading-none cursor-pointer"
                  >
                    −
                  </button>
                  <span className="min-w-[2.2rem] text-center font-mono-num text-xs font-black text-amber-300">
                    #{save.kartNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => bumpKartNumber(1)}
                    aria-label="Sumar número"
                    className="w-5 h-5 rounded bg-white/10 hover:bg-white/20 text-white text-xs font-bold leading-none cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {KART_COLORS.map((c) => {
                  const active = save.kartColor.toLowerCase() === c.hex.toLowerCase();
                  return (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.label}
                      aria-label={c.label}
                      onClick={() => onUpdateSave({ kartColor: c.hex })}
                      className={`w-6 h-6 rounded-full border-2 transition cursor-pointer ${
                        active ? 'border-white scale-110 shadow-[0_0_0_2px_rgba(251,191,36,0.75)]' : 'border-white/30 hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Instrucciones claras */}
            <div className="mt-2 rounded-lg bg-black/40 border border-white/10 p-2 space-y-1">
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-rose-300">
                <Info className="w-3 h-3" /> Cómo se juega
              </div>
              <ul className="text-[11px] text-white/85 space-y-0.5 leading-snug">
                <li>• <strong>Circuito urbano en S y L:</strong> recorre las calles reales de Quito sin chocar contra las casas.</li>
                <li>• <strong>TURBO:</strong> acelera en rectas · <strong>FRENO:</strong> derrapa en curvas cerradas.</li>
                <li>• <strong>EMPUJE:</strong> choca lateralmente a los rivales (ellos también cometen errores y chocan).</li>
                <li>• <strong>Meta:</strong> completa 2 vueltas en el <strong>Podio (1.º, 2.º o 3.º)</strong>.</li>
              </ul>
            </div>

            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-200/90">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              Mejor puesto:{' '}
              <strong className="font-mono-num">
                {save.cochesBestPlace ? `${save.cochesBestPlace}.º lugar` : 'Sin récord aún'}
              </strong>
            </div>
          </div>
          <Button
            variant="danger"
            fullWidth
            onClick={() => {
              onClose();
              onStartCoches();
            }}
          >
            Correr por Quito
          </Button>
        </div>
      </div>
    </Modal>
  );
}
