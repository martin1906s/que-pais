import { ArrowLeft, Check, Eye } from 'lucide-react';
import { useState } from 'react';
import { ECUADOR_SKINS, SHOP_UPGRADES, getSkinPassive } from '../game/skinsAndShop';
import type { SaveProgress, ShopUpgradeId } from '../game/types';

interface ShopWardrobeScreenProps {
  save: SaveProgress;
  onSelectOrBuySkin: (skinId: string) => void;
  onPreviewSkin: (skinId: string | null) => void;
  onBuyUpgrade: (upgradeId: ShopUpgradeId) => void;
  onBack: () => void;
}

export function ShopWardrobeScreen({
  save,
  onSelectOrBuySkin,
  onPreviewSkin,
  onBuyUpgrade,
  onBack,
}: ShopWardrobeScreenProps) {
  const [tab, setTab] = useState<'skins' | 'upgrades'>('skins');
  const [previewId, setPreviewId] = useState<string>(save.selectedSkinId);

  const previewSkinObj = ECUADOR_SKINS.find((s) => s.id === previewId);
  const isPreviewOwned =
    !previewSkinObj ||
    previewSkinObj.price === 0 ||
    save.unlockedSkins.includes(previewSkinObj.id);

  const handleRowTap = (skinId: string) => {
    setPreviewId(skinId);
    onPreviewSkin(skinId);
  };

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex justify-between safe-hud">
      {/* Left side stays OPEN so the close-up 3D rotating character is clearly visible! */}
      <div className="pointer-events-auto flex flex-col justify-between items-start">
        <button
          type="button"
          onClick={() => {
            onPreviewSkin(null);
            onBack();
          }}
          className="game-btn game-btn-dark text-xs px-3.5 py-2"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Menú</span>
        </button>

        {/* Compact floating badge showing currently previewed skin */}
        {tab === 'skins' && previewSkinObj && (
          <div className="floating-glass px-3.5 py-2 rounded-2xl max-w-[38vw]">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
              <Eye className="w-3 h-3" />
              <span>{isPreviewOwned ? 'Vista previa' : 'Probando sin comprar'}</span>
            </div>
            <div className="font-game text-sm sm:text-base font-black text-white truncate">
              {previewSkinObj.name}
            </div>
            {!isPreviewOwned && (
              <button
                type="button"
                disabled={save.walletPlatica < previewSkinObj.price}
                onClick={() => {
                  onSelectOrBuySkin(previewSkinObj.id);
                  onPreviewSkin(null);
                }}
                className="game-btn game-btn-gold text-[11px] px-3 py-1 mt-1.5"
              >
                Comprar · ${previewSkinObj.price}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Right Floating Translucent Panel */}
      <aside className="pointer-events-auto w-[54%] max-w-md h-full floating-glass rounded-2xl flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTab('skins')}
              className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                tab === 'skins' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
              }`}
            >
              Trajes
            </button>
            <button
              type="button"
              onClick={() => setTab('upgrades')}
              className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                tab === 'upgrades' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
              }`}
            >
              Mejoras
            </button>
          </div>
          <span className="font-mono-num text-sm font-black text-amber-300">
            ${save.walletPlatica}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar divide-y divide-white/10 px-4">
          {tab === 'skins'
            ? ECUADOR_SKINS.map((skin) => {
                const owned = skin.price === 0 || save.unlockedSkins.includes(skin.id);
                const selected = save.selectedSkinId === skin.id;
                const isPreviewing = previewId === skin.id;
                const canAfford = save.walletPlatica >= skin.price;
                return (
                  <div
                    key={skin.id}
                    onClick={() => handleRowTap(skin.id)}
                    className={`py-2.5 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                      isPreviewing ? 'bg-white/[0.06] -mx-4 px-4' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-6 h-6 rounded-full shrink-0 border-2"
                        style={{
                          backgroundColor: skin.swatchHex,
                          borderColor: isPreviewing ? '#fbbf24' : skin.accentHex,
                        }}
                      />
                      <div className="min-w-0">
                        <div className="font-game text-xs sm:text-sm font-bold text-white truncate">
                          {skin.name}
                        </div>
                        <div className="text-[10px] text-emerald-300 font-semibold truncate">
                          {getSkinPassive(skin.id).label}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!owned && !canAfford}
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewId(skin.id);
                        onSelectOrBuySkin(skin.id);
                        onPreviewSkin(null);
                      }}
                      className={`game-btn text-[11px] px-3 py-1 shrink-0 ${
                        selected
                          ? 'game-btn-emerald'
                          : owned
                            ? 'game-btn-dark'
                            : 'game-btn-gold'
                      }`}
                    >
                      {selected ? (
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      ) : owned ? (
                        'Usar'
                      ) : (
                        `$${skin.price}`
                      )}
                    </button>
                  </div>
                );
              })
            : SHOP_UPGRADES.map((up) => {
                const owned = save.unlockedUpgrades.includes(up.id);
                const canAfford = save.walletPlatica >= up.price;
                return (
                  <div key={up.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-game text-xs sm:text-sm font-bold text-white truncate">
                        {up.name}
                      </div>
                      <div className="text-[10px] text-emerald-300 font-semibold truncate">
                        {up.effectBadge}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={owned || !canAfford}
                      onClick={() => onBuyUpgrade(up.id)}
                      className={`game-btn text-[11px] px-3 py-1 shrink-0 ${
                        owned ? 'game-btn-emerald' : 'game-btn-gold'
                      }`}
                    >
                      {owned ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : `$${up.price}`}
                    </button>
                  </div>
                );
              })}
        </div>
      </aside>
    </div>
  );
}
