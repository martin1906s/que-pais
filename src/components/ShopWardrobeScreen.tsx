import {
  ArrowLeft,
  Check,
  Coins,
  CookingPot,
  Footprints,
  Lock,
  Megaphone,
  PawPrint,
  Shield,
  Shirt,
  Sparkles,
  Store,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ECUADOR_PETS, ECUADOR_SKINS, SHOP_UPGRADES, getSkinPassive } from '../game/skinsAndShop';
import type { PetId, SaveProgress, ShopUpgradeId, SkinSpec } from '../game/types';
import { Button, SegmentedControl, uiConfirm, uiTick, useCountUp } from './ui';

interface ShopWardrobeScreenProps {
  save: SaveProgress;
  onSelectOrBuySkin: (skinId: string) => void;
  onPreviewSkin: (skinId: string | null) => void;
  onSelectOrBuyPet: (petId: PetId) => void;
  onPreviewPet: (petId: PetId) => void;
  onBuyUpgrade: (upgradeId: ShopUpgradeId) => void;
  onPreviewUpgrade: (upgradeId: ShopUpgradeId | null) => void;
  onBack: () => void;
}

type Tab = 'skins' | 'pets' | 'upgrades';

const UPGRADE_ICONS: Record<ShopUpgradeId, LucideIcon> = {
  megafono: Megaphone,
  zapatos_marcha: Footprints,
  escudo_pueblo: Shield,
  caja_cacerolas: CookingPot,
};

/** El traje secreto no se compra: se gana con reliquias o estrellas. */
const SECRET_PRICE = 9999;
/** Cuánto dura el sello «¡Vendido!» tras una compra (ms). */
const SOLD_STAMP_MS = 1800;

type SkinState = 'wearing' | 'owned' | 'buyable' | 'short' | 'secret';

function skinState(skin: SkinSpec, save: SaveProgress): SkinState {
  const owned = skin.price === 0 || save.unlockedSkins.includes(skin.id);
  if (save.selectedSkinId === skin.id) return 'wearing';
  if (owned) return 'owned';
  if (skin.price >= SECRET_PRICE) return 'secret';
  return save.walletPlatica >= skin.price ? 'buyable' : 'short';
}

/**
 * Bazar como puesto de mercado: toldo tricolor, prendas con etiqueta de precio
 * y un cartel con el detalle del traje junto al personaje 3D (que queda a la vista).
 */
export function ShopWardrobeScreen({
  save,
  onSelectOrBuySkin,
  onPreviewSkin,
  onSelectOrBuyPet,
  onPreviewPet,
  onBuyUpgrade,
  onPreviewUpgrade,
  onBack,
}: ShopWardrobeScreenProps) {
  const [tab, setTab] = useState<Tab>('skins');
  const [previewId, setPreviewId] = useState<string>(save.selectedSkinId);
  const [previewUpgradeId, setPreviewUpgradeId] = useState<ShopUpgradeId | null>(null);
  const [soldId, setSoldId] = useState<string | null>(null);
  const soldTimer = useRef<number | undefined>(undefined);
  const wallet = useCountUp(save.walletPlatica);
  useEffect(() => () => window.clearTimeout(soldTimer.current), []);

  const stampSold = (id: string) => {
    uiConfirm();
    setSoldId(id);
    window.clearTimeout(soldTimer.current);
    soldTimer.current = window.setTimeout(() => setSoldId(null), SOLD_STAMP_MS);
  };

  const preview = ECUADOR_SKINS.find((s) => s.id === previewId) ?? ECUADOR_SKINS[0];
  const previewState = skinState(preview, save);

  const pickSkin = (skin: SkinSpec) => {
    uiTick();
    setPreviewId(skin.id);
    onPreviewSkin(skin.id);
  };

  const actOnSkin = (skin: SkinSpec) => {
    const state = skinState(skin, save);
    if (state === 'short' || state === 'secret' || state === 'wearing') return;
    if (state === 'buyable') stampSold(skin.id);
    else uiTick();
    onSelectOrBuySkin(skin.id);
    onPreviewSkin(null);
  };

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex justify-between gap-3 safe-hud">
      {/* Columna izquierda: deja ver al personaje 3D en el centro */}
      <div className="pointer-events-auto flex flex-col justify-between items-start min-w-0 w-[40%]">
        <Button
          variant="dark"
          size="sm"
          icon={ArrowLeft}
          onClick={() => {
            onPreviewSkin(null);
            onPreviewPet(save.selectedPetId);
            onPreviewUpgrade(null);
            onBack();
          }}
        >
          Menú
        </Button>

        {tab === 'skins' && (
          <SkinDetail
            key={preview.id}
            skin={preview}
            state={previewState}
            wallet={save.walletPlatica}
            sold={soldId === preview.id}
            onAct={() => actOnSkin(preview)}
          />
        )}
      </div>

      {/* Puesto del mercado */}
      <aside className="stall pointer-events-auto w-[56%] max-w-[480px] h-full flex flex-col" aria-label="Bazar">
        <div className="stall-awning" aria-hidden="true" />

        <div className="px-3 pt-2 pb-2 flex items-center gap-2">
          <h1 className="flex items-center gap-1.5 font-headline uppercase text-[22px] leading-none text-[var(--ink)] shrink-0">
            <Store className="w-5 h-5" aria-hidden="true" />
            Bazar
          </h1>
          <SegmentedControl<Tab>
            label="Sección del bazar"
            className="flex-1 min-w-0"
            options={[
              { value: 'skins', label: 'Trajes' },
              { value: 'pets', label: 'Mascotas' },
              { value: 'upgrades', label: 'Mejoras' },
            ]}
            value={tab}
            onChange={(t) => {
              uiTick();
              setTab(t);
              if (t !== 'skins') onPreviewSkin(null);
              if (t !== 'upgrades') {
                setPreviewUpgradeId(null);
                onPreviewUpgrade(null);
              } else {
                const firstUp = SHOP_UPGRADES[0].id;
                setPreviewUpgradeId(firstUp);
                onPreviewUpgrade(firstUp);
              }
            }}
          />
          <span className="wallet-chip" aria-label={`Platica: ${save.walletPlatica} dólares`}>
            <Coins className="w-4 h-4" aria-hidden="true" />
            <span className="tabular-nums">${wallet}</span>
          </span>
        </div>

        <div key={tab} className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-3 pb-3">
          {tab === 'skins' ? (
            <ul key="skins" className="stagger-in grid grid-cols-2 gap-2">
              {ECUADOR_SKINS.map((skin, i) => (
                <li key={skin.id} style={{ '--i': i } as CSSProperties}>
                  <SkinCard
                    skin={skin}
                    state={skinState(skin, save)}
                    previewing={previewId === skin.id}
                    sold={soldId === skin.id}
                    onPick={() => pickSkin(skin)}
                  />
                </li>
              ))}
            </ul>
          ) : tab === 'pets' ? (
            <ul key="pets" className="stagger-in grid grid-cols-1 gap-2">
              {ECUADOR_PETS.map((pet, i) => {
                const owned = save.unlockedPets.includes(pet.id);
                const equipped = save.selectedPetId === pet.id;
                const short = pet.price - save.walletPlatica;
                return (
                  <li key={pet.id} style={{ '--i': i } as CSSProperties}>
                    <div
                      onClick={() => {
                        uiTick();
                        onPreviewPet(pet.id);
                      }}
                      className={`stall-item flex items-center gap-3 p-2.5 cursor-pointer ${equipped ? 'is-owned' : ''}`}
                    >
                      <span
                        className="w-12 h-12 shrink-0 rounded-lg border-2 border-black flex items-center justify-center text-slate-950"
                        style={{ backgroundColor: pet.accentHex }}
                      >
                        <PawPrint className="w-6 h-6" aria-hidden="true" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="font-headline uppercase text-[17px] leading-tight truncate">{pet.name}</p>
                        <p className="text-[12px] text-stone-600 leading-snug line-clamp-2">{pet.description}</p>
                        <span className="perk-chip mt-1">{pet.bonusLabel}</span>
                      </div>
                      {equipped ? (
                        <Button
                          variant="dark"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            uiTick();
                            onSelectOrBuyPet('none');
                          }}
                        >
                          Quitar
                        </Button>
                      ) : owned ? (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            uiTick();
                            onSelectOrBuyPet(pet.id);
                          }}
                        >
                          Equipar
                        </Button>
                      ) : (
                        <Button
                          variant={short > 0 ? 'dark' : 'primary'}
                          disabled={short > 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            stampSold(pet.id);
                            onSelectOrBuyPet(pet.id);
                          }}
                          className="shrink-0 min-w-[86px] flex-col! gap-0! leading-none"
                        >
                          <span>${pet.price}</span>
                          {short > 0 && <span className="font-sans normal-case tracking-normal text-[10px] mt-0.5">Faltan ${short}</span>}
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <ul key="upgrades" className="stagger-in grid grid-cols-1 gap-2">
              {SHOP_UPGRADES.map((up, i) => {
                const owned = save.unlockedUpgrades.includes(up.id);
                const short = up.price - save.walletPlatica;
                const Icon = UPGRADE_ICONS[up.id] ?? Sparkles;
                const isPreviewing = previewUpgradeId === up.id;
                return (
                  <li key={up.id} style={{ '--i': i } as CSSProperties}>
                    <div
                      onClick={() => {
                        uiTick();
                        setPreviewUpgradeId(up.id);
                        onPreviewUpgrade(up.id);
                      }}
                      className={`stall-item flex items-center gap-3 p-2.5 cursor-pointer ${
                        isPreviewing ? 'is-previewing' : owned ? 'is-owned' : ''
                      }`}
                    >
                      <span
                        className="w-12 h-12 shrink-0 rounded-lg border-2 border-black flex items-center justify-center text-white"
                        style={{ backgroundColor: up.accentHex }}
                      >
                        <Icon className="w-6 h-6" aria-hidden="true" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="font-headline uppercase text-[17px] leading-tight truncate">{up.name}</p>
                        <p className="text-[12px] text-stone-600 leading-snug line-clamp-2">{up.description}</p>
                        <span className="perk-chip mt-1">{up.effectBadge}</span>
                      </div>
                      {owned ? (
                        <span className={`sold-stamp ${soldId === up.id ? 'stamp-pop' : ''}`}>
                          {soldId === up.id ? '¡Vendido!' : 'Tuyo'}
                        </span>
                      ) : (
                        <Button
                          variant={short > 0 ? 'dark' : 'primary'}
                          disabled={short > 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            stampSold(up.id);
                            setPreviewUpgradeId(up.id);
                            onPreviewUpgrade(up.id);
                            onBuyUpgrade(up.id);
                          }}
                          className="shrink-0 min-w-[86px] flex-col! gap-0! leading-none"
                          aria-label={short > 0 ? `${up.name}: te faltan ${short} dólares` : `Comprar ${up.name} por ${up.price} dólares`}
                        >
                          <span>${up.price}</span>
                          {short > 0 && <span className="font-sans normal-case tracking-normal text-[10px] mt-0.5">Faltan ${short}</span>}
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}

/* ───────── Tarjeta de traje en el puesto ───────── */

function SkinCard({
  skin,
  state,
  previewing,
  sold,
  onPick,
}: {
  skin: SkinSpec;
  state: SkinState;
  previewing: boolean;
  sold: boolean;
  onPick: () => void;
}) {
  const passive = getSkinPassive(skin.id);
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={previewing}
      aria-label={`${skin.name}. ${passive.label}. ${STATE_LABEL[state](skin)}`}
      className={`stall-item w-full h-full min-h-[64px] flex items-center gap-2 p-2 text-left cursor-pointer ${
        previewing ? 'is-previewing' : ''
      }`}
    >
      <span className="swatch" style={{ '--a': skin.swatchHex, '--b': skin.accentHex } as CSSProperties} aria-hidden="true">
        {state === 'secret' && <Lock className="w-4 h-4 text-white drop-shadow" />}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block font-headline uppercase text-[14px] leading-[1.2] pt-1 line-clamp-2 break-words">{skin.name}</span>
        <span className="block text-[11px] font-bold text-[#15803d] truncate">{passive.label}</span>
      </span>
      <StateTag skin={skin} state={state} sold={sold} />
    </button>
  );
}

const STATE_LABEL: Record<SkinState, (s: SkinSpec) => string> = {
  wearing: () => 'Lo llevas puesto',
  owned: () => 'Ya es tuyo',
  buyable: (s) => `Cuesta ${s.price} dólares`,
  short: (s) => `Cuesta ${s.price} dólares, no te alcanza`,
  secret: () => 'Traje secreto',
};

function StateTag({ skin, state, sold }: { skin: SkinSpec; state: SkinState; sold: boolean }) {
  if (sold) return <span className="sold-stamp stamp-pop">¡Vendido!</span>;
  if (state === 'wearing')
    return (
      <span className="state-dot bg-[#1f9d55]" title="Puesto">
        <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" />
      </span>
    );
  if (state === 'owned')
    return (
      <span className="owned-tag" title="Ya es tuyo">
        Tuyo
      </span>
    );
  if (state === 'secret')
    return (
      <span className="price-tag is-secret" title="Secreto">
        ★
      </span>
    );
  return <span className={`price-tag ${state === 'short' ? 'is-short' : ''}`}>${skin.price}</span>;
}

/* ───────── Cartel de detalle junto al personaje ───────── */

function SkinDetail({
  skin,
  state,
  wallet,
  sold,
  onAct,
}: {
  skin: SkinSpec;
  state: SkinState;
  wallet: number;
  sold: boolean;
  onAct: () => void;
}) {
  const passive = getSkinPassive(skin.id);
  const short = skin.price - wallet;
  return (
    <div className="skin-detail w-full max-w-[300px] p-3" aria-live="polite">
      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-stone-500 truncate">{skin.region}</p>
      <h2 className="font-headline uppercase text-[24px] leading-[1.25] truncate">{skin.name}</h2>
      <p className="text-[12px] text-stone-700 leading-snug line-clamp-2 [@media(max-height:380px)]:hidden">
        {skin.description}
      </p>
      <span className="perk-chip mt-1.5">{passive.label}</span>

      <div className="mt-2">
        {sold ? (
          <span className="sold-stamp stamp-pop text-[18px]">¡Vendido! Ya lo llevas</span>
        ) : state === 'wearing' ? (
          <Button variant="success" icon={Check} disabled fullWidth>
            Lo llevas puesto
          </Button>
        ) : state === 'owned' ? (
          <Button variant="info" icon={Shirt} fullWidth onClick={onAct}>
            Ponérmelo
          </Button>
        ) : state === 'buyable' ? (
          <Button variant="primary" icon={Coins} fullWidth onClick={onAct}>
            Comprar · ${skin.price}
          </Button>
        ) : state === 'short' ? (
          <Button variant="dark" icon={Lock} disabled fullWidth>
            Te faltan ${short}
          </Button>
        ) : (
          <Button variant="dark" icon={Lock} disabled fullWidth className="normal-case! text-[13px]!">
            10 reliquias o 25 ★
          </Button>
        )}
      </div>
    </div>
  );
}
