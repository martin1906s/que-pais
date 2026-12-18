import { Award, Check, Flame, Gem, Globe, Lock, Shield, Star, Trophy, Zap } from 'lucide-react';
import type { CSSProperties } from 'react';
import { ACHIEVEMENTS } from '../game/achievements';
import type { SaveProgress } from '../game/types';
import { Modal, ProgressBar } from './ui';

interface AchievementsModalProps {
  open: boolean;
  save: SaveProgress;
  onClose: () => void;
}

const ICONS = { trophy: Trophy, star: Star, gem: Gem, shield: Shield, flame: Flame, zap: Zap, award: Award, globe: Globe };

export function AchievementsModal({ open, save, onClose }: AchievementsModalProps) {
  const unlocked = save.unlockedAchievements;
  const doneCount = ACHIEVEMENTS.filter((a) => unlocked.includes(a.id)).length;
  const earned = ACHIEVEMENTS.filter((a) => unlocked.includes(a.id)).reduce((sum, a) => sum + a.reward, 0);
  const total = ACHIEVEMENTS.reduce((sum, a) => sum + a.reward, 0);

  return (
    <Modal open={open} onClose={onClose} title="Logros" icon={Trophy} meta={`${doneCount}/${ACHIEVEMENTS.length}`} size="lg">
      <div className="px-4 pt-3 pb-1">
        <ProgressBar value={doneCount} max={ACHIEVEMENTS.length} label="Logros desbloqueados" />
        <p className="mt-1.5 text-[12px] text-white/70">
          Platica ganada: <span className="font-bold text-[var(--ec-yellow)]">${earned}</span> de ${total}
        </p>
      </div>

      <ul className="stagger-in grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-4 pt-2">
        {ACHIEVEMENTS.map((a, i) => {
          const done = unlocked.includes(a.id);
          const Icon = ICONS[a.icon];
          return (
            <li
              key={a.id}
              style={{ '--i': i } as CSSProperties}
              className={
                done
                  ? 'relative flex items-center gap-3 px-3 py-3 min-h-16 rounded-lg bg-[var(--paper)] text-[var(--ink)] border-2 border-black shadow-[3px_3px_0_#000]'
                  : 'relative flex items-center gap-3 px-3 py-3 min-h-16 rounded-lg bg-white/[0.04] text-white border-2 border-dashed border-white/25'
              }
            >
              <span
                className={
                  done
                    ? 'w-11 h-11 rounded-full flex items-center justify-center shrink-0 bg-[var(--ec-yellow)] border-2 border-black'
                    : 'w-11 h-11 rounded-full flex items-center justify-center shrink-0 bg-white/10 text-white/50'
                }
                aria-hidden="true"
              >
                {done ? <Icon className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
              </span>

              <span className="min-w-0 flex-1">
                <span className="block font-headline uppercase tracking-wide text-[16px] leading-tight truncate">
                  {a.title}
                </span>
                <span className={done ? 'block text-[12px] leading-snug text-stone-700' : 'block text-[12px] leading-snug text-white/60'}>
                  {a.desc}
                </span>
              </span>

              <span
                className={
                  done
                    ? 'font-headline text-[15px] shrink-0 px-1.5 py-0.5 rounded-sm bg-[#1f9d55] text-white border-2 border-black'
                    : 'font-headline text-[15px] shrink-0 text-white/45'
                }
              >
                +${a.reward}
              </span>

              {done && (
                <span
                  className="stamp-pop absolute -top-2.5 right-12 flex items-center gap-1 font-headline uppercase text-[12px] px-1.5 py-0.5 bg-[var(--ec-red)] text-white border-2 border-black rounded-sm"
                  style={{ '--i': i } as CSSProperties}
                >
                  <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
                  ¡Logrado!
                </span>
              )}
              <span className="sr-only">{done ? 'Desbloqueado' : 'Bloqueado'}</span>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
