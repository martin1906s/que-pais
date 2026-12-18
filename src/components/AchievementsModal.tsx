import { Award, Check, Flame, Gem, Globe, Shield, Star, Trophy, X, Zap } from 'lucide-react';
import { ACHIEVEMENTS } from '../game/achievements';
import type { SaveProgress } from '../game/types';

interface AchievementsModalProps {
  open: boolean;
  save: SaveProgress;
  onClose: () => void;
}

const ICONS = { trophy: Trophy, star: Star, gem: Gem, shield: Shield, flame: Flame, zap: Zap, award: Award, globe: Globe };

export function AchievementsModal({ open, save, onClose }: AchievementsModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85" onClick={onClose}>
      <div className="game-panel w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            <h2 className="font-game text-lg font-black text-white">
              Logros ({save.unlockedAchievements.length}/{ACHIEVEMENTS.length})
            </h2>
          </div>
          <button type="button" onClick={onClose} className="game-btn game-btn-dark w-8 h-8 p-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-4">
          {ACHIEVEMENTS.map((a) => {
            const done = save.unlockedAchievements.includes(a.id);
            const Icon = ICONS[a.icon];
            return (
              <div
                key={a.id}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl border ${
                  done ? 'bg-amber-400/12 border-amber-400/50' : 'bg-white/[0.03] border-white/10 opacity-65'
                }`}
              >
                <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${done ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-400'}`}>
                  {done ? <Check className="w-5 h-5 stroke-[3]" /> : <Icon className="w-4 h-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-game text-xs sm:text-sm font-bold text-white truncate">{a.title}</div>
                  <div className="text-[10px] text-slate-300 leading-tight">{a.desc}</div>
                </div>
                <span className="font-mono-num text-[11px] font-black text-emerald-300 shrink-0">
                  +${a.reward}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
