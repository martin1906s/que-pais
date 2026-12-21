import { Award, BookMarked, Car, Flame, Gem, IdCard, PawPrint, Star, Trophy, Volleyball } from 'lucide-react';
import { ACHIEVEMENTS } from '../game/achievements';
import { ERAS } from '../game/eras';
import { ECUADOR_PETS, getSkinById } from '../game/skinsAndShop';
import type { SaveProgress } from '../game/types';
import { Modal, ProgressBar } from './ui';

interface PassportModalProps {
  open: boolean;
  save: SaveProgress;
  onClose: () => void;
}

function getEcuadorRank(completedCount: number, totalStars: number): {
  title: string;
  subtitle: string;
  color: string;
  nextTarget: number;
} {
  if (completedCount >= 24 || totalStars >= 55) {
    return {
      title: 'Leyenda Tricolor',
      subtitle: 'Embajador máximo de la historia del Ecuador',
      color: '#FACC15',
      nextTarget: ERAS.length,
    };
  }
  if (completedCount >= 12 || totalStars >= 28) {
    return {
      title: 'Cronista Nacional',
      subtitle: 'Recorre Costa, Sierra, Amazonía y Galápagos',
      color: '#38BDF8',
      nextTarget: 24,
    };
  }
  if (completedCount >= 4 || totalStars >= 10) {
    return {
      title: 'Chulla Viajero',
      subtitle: 'Conoce bien las plazas, leyendas y tradiciones',
      color: '#4ADE80',
      nextTarget: 12,
    };
  }
  return {
    title: 'Turista Curioso',
    subtitle: 'Iniciando el viaje por las 4 regiones del Ecuador',
    color: '#FB923C',
    nextTarget: 4,
  };
}

/** 4.2 Pasaporte Ecuatoriano — Perfil del jugador con rango, estampas y récords */
export function PassportModal({ open, save, onClose }: PassportModalProps) {
  const completedCount = save.completedEras.length;
  const totalStars = Object.values(save.eraStars).reduce((a, b) => a + b, 0);
  const maxStars = ERAS.length * 3;
  const rank = getEcuadorRank(completedCount, totalStars);
  const skin = getSkinById(save.selectedSkinId);
  const pet = ECUADOR_PETS.find((p) => p.id === save.selectedPetId);

  return (
    <Modal open={open} onClose={onClose} title="Pasaporte Ecuatoriano" icon={IdCard} size="lg">
      <div className="p-3.5 space-y-3">
        {/* Official Navy & Gold Passport Header */}
        <div className="rounded-2xl border-2 border-amber-400/50 bg-gradient-to-br from-[#0b1f4b] via-[#102a63] to-[#081534] p-3.5 shadow-lg">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-block w-8 h-2.5 rounded-sm bg-gradient-to-r from-[#facc15] via-[#1d4ed8] to-[#dc2626] border border-black/40" />
                <span className="text-[10px] font-black uppercase tracking-[0.22em] text-amber-300/90">
                  República del Ecuador · Jugador
                </span>
              </div>
              <h3
                className="font-headline uppercase text-2xl leading-tight mt-1"
                style={{ color: rank.color }}
              >
                {rank.title}
              </h3>
              <p className="text-xs text-white/75">{rank.subtitle}</p>
            </div>
            <div className="text-right shrink-0 rounded-xl bg-black/35 border border-amber-400/30 px-3 py-1.5">
              <p className="text-[10px] uppercase font-bold text-amber-300/80">Puntaje Récord</p>
              <p className="font-mono-num text-xl font-black text-white">
                {save.bestScore.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="mt-3 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-bold text-white/80">
              <span>Progreso de sellos ({completedCount}/{ERAS.length})</span>
              <span>{Math.round((completedCount / ERAS.length) * 100)}%</span>
            </div>
            <ProgressBar
              value={completedCount}
              max={ERAS.length}
              label="Progreso del Pasaporte"
            />
          </div>

          {/* Equipped profile pills */}
          <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-white font-semibold">
              <Award className="w-3 h-3 text-amber-300" /> Traje: {skin.name}
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-white font-semibold">
              <PawPrint className="w-3 h-3 text-emerald-300" /> Mascota: {pet ? pet.name : 'Ninguna'}
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-white font-semibold">
              <Car className="w-3 h-3 text-rose-300" /> Coche #{save.kartNumber}
            </span>
          </div>
        </div>

        {/* 6 Stat Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <div className="rounded-xl bg-slate-900/85 border border-white/15 p-2.5 flex items-center gap-2.5">
            <BookMarked className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <p className="text-[10px] uppercase font-bold text-white/60">Estampas</p>
              <p className="font-mono-num text-base font-black text-white">
                {completedCount}/{ERAS.length}
              </p>
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/85 border border-white/15 p-2.5 flex items-center gap-2.5">
            <Star className="w-5 h-5 text-yellow-400 fill-yellow-400 shrink-0" />
            <div>
              <p className="text-[10px] uppercase font-bold text-white/60">Estrellas</p>
              <p className="font-mono-num text-base font-black text-white">
                {totalStars}/{maxStars}
              </p>
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/85 border border-white/15 p-2.5 flex items-center gap-2.5">
            <Gem className="w-5 h-5 text-cyan-400 shrink-0" />
            <div>
              <p className="text-[10px] uppercase font-bold text-white/60">Reliquias</p>
              <p className="font-mono-num text-base font-black text-white">
                {save.foundRelics.length}/{ERAS.length}
              </p>
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/85 border border-white/15 p-2.5 flex items-center gap-2.5">
            <Volleyball className="w-5 h-5 text-amber-300 shrink-0" />
            <div>
              <p className="text-[10px] uppercase font-bold text-white/60">Ecuavóley</p>
              <p className="font-mono-num text-base font-black text-white">
                {save.ecuavoleyWins} vict.
              </p>
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/85 border border-white/15 p-2.5 flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-rose-400 shrink-0" />
            <div>
              <p className="text-[10px] uppercase font-bold text-white/60">Coches Quito</p>
              <p className="font-mono-num text-base font-black text-white">
                {save.cochesBestPlace ? `${save.cochesBestPlace}.º lugar` : 'Sin podio'}
              </p>
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/85 border border-white/15 p-2.5 flex items-center gap-2.5">
            <Flame className="w-5 h-5 text-orange-400 shrink-0" />
            <div>
              <p className="text-[10px] uppercase font-bold text-white/60">Racha / Logros</p>
              <p className="font-mono-num text-base font-black text-white">
                {save.loginStreak}d · {save.unlockedAchievements.length}/{ACHIEVEMENTS.length}
              </p>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
