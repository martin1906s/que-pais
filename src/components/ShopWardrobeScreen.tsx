import { useState } from 'react';
import { ECUADOR_SKINS, SHOP_UPGRADES } from '../game/skinsAndShop';
import type { SaveProgress, ShopUpgradeId } from '../game/types';

interface ShopWardrobeScreenProps {
  save: SaveProgress;
  onSelectOrBuySkin: (skinId: string) => void;
  onBuyUpgrade: (upgradeId: ShopUpgradeId) => void;
  onBack: () => void;
}

export function ShopWardrobeScreen({
  save,
  onSelectOrBuySkin,
  onBuyUpgrade,
  onBack,
}: ShopWardrobeScreenProps) {
  const [tab, setTab] = useState<'skins' | 'upgrades'>('skins');

  const baseSkins = ECUADOR_SKINS.filter((s) => s.price === 0);
  const shopSkins = ECUADOR_SKINS.filter((s) => s.price > 0);

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col bg-[#0a0f1c]/95 px-5 sm:px-10 py-6 overflow-y-auto"
      data-testid="shop-wardrobe-screen"
    >
      {/* Header */}
      <div className="max-w-5xl w-full mx-auto flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/15">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onBack}
            className="game-btn game-btn-dark text-sm px-4 py-2 whitespace-nowrap"
          >
            ← Menú
          </button>
          <div>
            <h1 className="font-game text-2xl sm:text-3xl font-bold text-white leading-none">
              Tienda del Pueblo y Vestimentas
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Elige vestimentas de las 4 regiones del Ecuador o invierte tu Platica en mejoras
            </p>
          </div>
        </div>

        <div className="flex items-baseline gap-2.5" data-testid="shop-wallet">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Billetera
          </span>
          <span className="font-mono-num text-2xl font-bold text-amber-400">
            ${save.walletPlatica}
          </span>
        </div>
      </div>

      {/* Category Tabs (open hairline underline instead of boxy tabs) */}
      <div className="max-w-5xl w-full mx-auto mt-4 pb-3 border-b border-white/10 flex gap-6 text-sm sm:text-base font-game font-bold">
        <button
          type="button"
          data-testid="tab-skins"
          onClick={() => setTab('skins')}
          className={`pb-1 border-b-2 transition-colors cursor-pointer ${
            tab === 'skins'
              ? 'border-amber-400 text-amber-300'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          Vestimentas Ecuatorianas ({ECUADOR_SKINS.length})
        </button>
        <button
          type="button"
          data-testid="tab-upgrades"
          onClick={() => setTab('upgrades')}
          className={`pb-1 border-b-2 transition-colors cursor-pointer ${
            tab === 'upgrades'
              ? 'border-amber-400 text-amber-300'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          Apoyo del Pueblo y Mejoras ({SHOP_UPGRADES.length})
        </button>
      </div>

      {/* Tab Content (Open Hairline Rows — NO nested cards) */}
      <div className="max-w-5xl w-full mx-auto mt-6 pb-12">
        {tab === 'skins' ? (
          <div className="space-y-8">
            <section>
              <h2 className="font-game text-sm font-bold uppercase tracking-widest text-amber-400 mb-3">
                Vestimentas Base del Ecuador · Gratis (4 Regiones)
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 divide-y divide-white/10 md:divide-y-0">
                {baseSkins.map((skin) => {
                  const selected = save.selectedSkinId === skin.id;
                  return (
                    <div
                      key={skin.id}
                      className={`py-4 border-b border-white/10 flex items-center justify-between gap-4 ${
                        selected ? 'border-b-amber-400/60' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full shrink-0 border border-white/30"
                            style={{ backgroundColor: skin.swatchHex }}
                          />
                          <span
                            className="w-3 h-3 rounded-full shrink-0 border border-white/30"
                            style={{ backgroundColor: skin.accentHex }}
                          />
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-sky-400">
                            {skin.region}
                          </span>
                        </div>
                        <h3 className="font-game text-base sm:text-lg font-bold text-white mt-1">
                          {skin.name}
                        </h3>
                        <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                          {skin.description}
                        </p>
                      </div>

                      <button
                        type="button"
                        data-testid={`skin-btn-${skin.id}`}
                        onClick={() => onSelectOrBuySkin(skin.id)}
                        className={`game-btn px-4 py-2 text-xs shrink-0 whitespace-nowrap ${
                          selected ? 'game-btn-emerald' : 'game-btn-gold'
                        }`}
                      >
                        {selected ? '✓ Equipada' : 'Usar'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            <section>
              <h2 className="font-game text-sm font-bold uppercase tracking-widest text-amber-400 mb-3">
                Trajes Especiales · Compra con Platica
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10">
                {shopSkins.map((skin) => {
                  const owned = save.unlockedSkins.includes(skin.id);
                  const selected = save.selectedSkinId === skin.id;
                  const canAfford = save.walletPlatica >= skin.price;
                  return (
                    <div
                      key={skin.id}
                      className={`py-4 border-b border-white/10 flex items-center justify-between gap-4 ${
                        selected ? 'border-b-amber-400/60' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[11px]">
                          <span
                            className="w-3 h-3 rounded-full shrink-0 border border-white/30"
                            style={{ backgroundColor: skin.swatchHex }}
                          />
                          <span className="font-semibold uppercase tracking-wide text-amber-300">
                            {skin.region}
                          </span>
                          <span className="text-slate-500">·</span>
                          <span className="font-mono-num font-bold text-emerald-400">
                            {owned ? 'Desbloqueado' : `$${skin.price}`}
                          </span>
                        </div>
                        <h3 className="font-game text-base sm:text-lg font-bold text-white mt-1">
                          {skin.name}
                        </h3>
                        <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                          {skin.description}
                        </p>
                      </div>

                      <button
                        type="button"
                        data-testid={`skin-btn-${skin.id}`}
                        disabled={!owned && !canAfford}
                        onClick={() => onSelectOrBuySkin(skin.id)}
                        className={`game-btn px-4 py-2 text-xs shrink-0 whitespace-nowrap ${
                          selected
                            ? 'game-btn-emerald'
                            : owned
                              ? 'game-btn-gold'
                              : canAfford
                                ? 'game-btn-blue'
                                : 'game-btn-dark'
                        }`}
                      >
                        {selected
                          ? '✓ Equipada'
                          : owned
                            ? 'Equipar'
                            : canAfford
                              ? `Comprar $${skin.price}`
                              : `Faltan $${skin.price - save.walletPlatica}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        ) : (
          <div className="space-y-8">
            <section className="divide-y divide-white/10">
              {SHOP_UPGRADES.map((upg) => {
                const owned = save.unlockedUpgrades.includes(upg.id);
                const canAfford = save.walletPlatica >= upg.price;
                return (
                  <div
                    key={upg.id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="font-mono-num text-[11px] font-bold px-2 py-0.5 rounded text-white"
                          style={{ backgroundColor: upg.accentHex }}
                        >
                          {upg.effectBadge}
                        </span>
                        <span className="font-mono-num text-xs font-bold text-amber-400">
                          {owned ? 'ACTIVO' : `$${upg.price}`}
                        </span>
                      </div>
                      <h3 className="font-game text-lg font-bold text-white mt-1.5">{upg.name}</h3>
                      <p className="text-xs sm:text-sm text-slate-300 mt-0.5 leading-relaxed max-w-2xl">
                        {upg.description}
                      </p>
                    </div>

                    <button
                      type="button"
                      data-testid={`upgrade-btn-${upg.id}`}
                      disabled={owned || !canAfford}
                      onClick={() => onBuyUpgrade(upg.id)}
                      className={`game-btn px-5 py-2 text-xs sm:text-sm shrink-0 whitespace-nowrap ${
                        owned
                          ? 'game-btn-emerald'
                          : canAfford
                            ? 'game-btn-gold'
                            : 'game-btn-dark'
                      }`}
                    >
                      {owned
                        ? '✓ Mejora Activa'
                        : canAfford
                          ? `Comprar $${upg.price}`
                          : `Faltan $${upg.price - save.walletPlatica}`}
                    </button>
                  </div>
                );
              })}
            </section>

            <section className="pt-5 border-t border-white/15">
              <h3 className="font-game text-sm font-bold uppercase tracking-widest text-amber-400">
                Acciones de Apoyo del Pueblo en Vivo
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-3 text-xs">
                <div>
                  <div className="text-emerald-400 font-game font-bold">[1] Convocar Marcha · $50 base</div>
                  <p className="text-slate-300 mt-1 leading-relaxed">
                    Llama a 2 ciudadanos aliados con carteles que te acompañan y frenan a los enemigos. Las decisiones honestas abaratan esta acción.
                  </p>
                </div>
                <div>
                  <div className="text-red-400 font-game font-bold">[2] Cacerolazo Masivo · $65 base</div>
                  <p className="text-slate-300 mt-1 leading-relaxed">
                    Onda expansiva gigante que aturde a todos los represores y despeja las zonas de resistencia.
                  </p>
                </div>
                <div>
                  <div className="text-amber-400 font-game font-bold">[3] Encebollado Solidario · $40</div>
                  <p className="text-slate-300 mt-1 leading-relaxed">
                    Recupera +2 corazones de Aguante al instante en medio de cualquier protesta.
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
