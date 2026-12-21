import { Check, Coins, Flame, Gift } from 'lucide-react';
import { DAILY_STREAK_REWARDS, getDailyStreakStatus } from '../game/rules';
import type { SaveProgress } from '../game/types';
import { Button, Modal } from './ui';

interface DailyStreakModalProps {
  open: boolean;
  save: SaveProgress;
  onClaim: () => void;
  onClose: () => void;
}

/** 2.2 Racha Diaria ("La Yapa del Día") — recompensas crecientes de 7 días */
export function DailyStreakModal({ open, save, onClaim, onClose }: DailyStreakModalProps) {
  const status = getDailyStreakStatus(save);

  return (
    <Modal open={open} onClose={onClose} title="La Yapa del Día" icon={Gift} size="md">
      <div className="p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2 rounded-xl bg-gradient-to-r from-amber-500/20 via-yellow-500/10 to-rose-500/20 border border-amber-400/35 px-3 py-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              Racha de visitas diarias
            </p>
            <p className="text-xs text-white/80">
              Entra cada día por tu yapa de Platica. ¡El día 7 trae premio gigante!
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/50 border border-amber-400/40 font-mono-num text-sm font-black text-amber-300 shrink-0">
            <Flame className="w-4 h-4 text-orange-400" />
            {status.currentStreak}d
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {DAILY_STREAK_REWARDS.map((amount, idx) => {
            const isPast = status.canClaim ? idx < status.nextDayIndex : idx <= status.nextDayIndex;
            const isToday = status.canClaim && idx === status.nextDayIndex;
            const isDay7 = idx === 6;
            return (
              <div
                key={idx}
                className={`rounded-xl border-2 p-1.5 flex flex-col items-center justify-between text-center gap-1 transition ${
                  isToday
                    ? 'border-amber-300 bg-amber-400/25 shadow-[0_0_16px_rgba(250,204,21,0.35)] scale-[1.04]'
                    : isPast
                      ? 'border-emerald-400/50 bg-emerald-500/15 opacity-80'
                      : isDay7
                        ? 'border-rose-400/45 bg-rose-500/15'
                        : 'border-white/15 bg-slate-900/75'
                }`}
              >
                <span className="text-[9px] font-black uppercase tracking-wider text-white/75">
                  Día {idx + 1}
                </span>
                {isPast ? (
                  <Check className="w-4 h-4 text-emerald-400 stroke-[3]" />
                ) : (
                  <Coins className={`w-4 h-4 ${isDay7 ? 'text-amber-300' : 'text-yellow-400'}`} />
                )}
                <span className="font-mono-num text-[11px] font-black text-white">
                  +${amount}
                </span>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-2 pt-1">
          {status.canClaim ? (
            <Button
              variant="primary"
              fullWidth
              icon={Gift}
              onClick={() => {
                onClaim();
                onClose();
              }}
            >
              Cobrar +${status.reward} Platica
            </Button>
          ) : (
            <Button variant="dark" fullWidth onClick={onClose}>
              ¡Yapa de hoy cobrada! Vuelve mañana
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
