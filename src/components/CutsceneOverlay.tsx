import { Heart, MessageCircle, Music, Share2 } from 'lucide-react';
import type { HudSnapshot } from '../game/types';
import { SkipButton } from './ui';

type Cutscene = NonNullable<HudSnapshot['cutscene']>;

interface CutsceneOverlayProps {
  cutscene: Cutscene;
  onSkip: () => void;
}

/** «1830 · LA FUNDACIÓN…» → kicker «1830», title «LA FUNDACIÓN…». */
function splitCaption(caption: string): { kicker: string | null; title: string } {
  const i = caption.indexOf(' · ');
  if (i <= 0) return { kicker: null, title: caption };
  return { kicker: caption.slice(0, i), title: caption.slice(i + 3) };
}

/**
 * Capa de las escenas cortas (intro del capítulo, gol, memoria, video parodia):
 * franjas de cine, botón Saltar grande y un cartel de título según el tipo.
 * Quien lo usa le pone key por escena para que la entrada se repita.
 */
export function CutsceneOverlay({ cutscene: cs, onSkip }: CutsceneOverlayProps) {
  const cinematic = cs.kind !== 'tiktok';
  const { kicker, title } = splitCaption(cs.caption);

  return (
    <div
      className={`cutscene fixed inset-0 z-40 pointer-events-none is-${cs.kind}`}
      role="region"
      aria-label="Escena"
      aria-live="polite"
    >
      {cinematic && (
        <>
          <div className="cutscene-bar is-top" aria-hidden="true" />
          <div className="cutscene-bar is-bottom" aria-hidden="true" />
        </>
      )}

      <div className="absolute top-0 right-0 safe-hud">
        <SkipButton onSkip={onSkip} />
      </div>

      {cs.kind === 'tiktok' && (
        <div className="cutscene-social" aria-hidden="true">
          <span>
            <Heart className="w-7 h-7 fill-current text-[var(--ec-red)]" />
            142K
          </span>
          <span>
            <MessageCircle className="w-7 h-7" />
            8.4K
          </span>
          <span>
            <Share2 className="w-7 h-7" />
            21K
          </span>
        </div>
      )}

      <div className="cutscene-stage safe-hud">
        {cs.kind === 'memorial' && (
          <div className="cutscene-memorial">
            <p className="cutscene-memorial-kicker">Memoria cívica</p>
            <p className="cutscene-memorial-text">{cs.caption}</p>
            {cs.subtext && <p className="cutscene-memorial-sub">{cs.subtext}</p>}
          </div>
        )}

        {cs.kind === 'gol_2001' && (
          <div className="cutscene-goal">
            <p className="cutscene-goal-shout">{kicker ?? cs.caption}</p>
            {kicker && <span className="cutscene-stamp">{title}</span>}
            {cs.subtext && <p className="cutscene-tag is-blue">{cs.subtext}</p>}
          </div>
        )}

        {(cs.kind === 'story_pan' || cs.kind === 'intro_dance') && (
          <div className="cutscene-title">
            {kicker && <span className="cutscene-stamp">{kicker}</span>}
            <h2 className="cutscene-headline">{title}</h2>
            <span className="cutscene-rule tricolor" aria-hidden="true" />
            {cs.subtext && <p className="cutscene-tag">{cs.subtext}</p>}
          </div>
        )}

        {cs.kind === 'tiktok' && (
          <div className="cutscene-post">
            {cs.handle && <span className="cutscene-handle">● {cs.handle}</span>}
            <p className="cutscene-post-caption">{cs.caption}</p>
            {cs.subtext && (
              <p className="cutscene-post-sound">
                <Music className="w-4 h-4 text-[var(--ec-yellow)]" aria-hidden="true" />
                {cs.subtext}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
