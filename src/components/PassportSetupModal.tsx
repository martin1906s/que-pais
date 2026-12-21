import { Check, IdCard } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import {
  cleanPlayerName,
  ECUADOR_PROVINCES,
  PHOTO_BACKGROUNDS,
  PLAYER_NAME_MAX,
} from '../game/rules';
import { ECUADOR_SKINS, getSkinById } from '../game/skinsAndShop';
import type { SaveProgress } from '../game/types';
import { PassportPhoto } from './PassportModal';
import { Button, Modal, uiConfirm, uiTick } from './ui';

type PassportPatch = Pick<SaveProgress, 'playerName' | 'playerProvince' | 'photoBg' | 'selectedSkinId' | 'passportCreated'>;

interface PassportSetupModalProps {
  open: boolean;
  /** «create»: primera vez (se puede dejar para luego). «edit»: desde el pasaporte. */
  mode: 'create' | 'edit';
  save: SaveProgress;
  onSave: (patch: PassportPatch) => void;
  onClose: () => void;
}

/**
 * «Crea tu pasaporte»: el jugador escribe su nombre, elige provincia, traje para la
 * foto y color de fondo. La vista previa del pasaporte cambia mientras escribe.
 */
export function PassportSetupModal({ open, mode, save, onSave, onClose }: PassportSetupModalProps) {
  const nameId = useId();
  const provinceId = useId();
  const [name, setName] = useState(save.playerName);
  const [province, setProvince] = useState(save.playerProvince);
  const [bg, setBg] = useState(save.photoBg);
  const [skinId, setSkinId] = useState(save.selectedSkinId);

  // Al abrir, parte de lo que ya está guardado.
  useEffect(() => {
    if (!open) return;
    setName(save.playerName);
    setProvince(save.playerProvince);
    setBg(save.photoBg);
    setSkinId(save.selectedSkinId);
    // Solo al abrir: no pisar lo que el jugador está escribiendo.
  }, [open]);

  const skin = getSkinById(skinId);
  const ownedSkins = ECUADOR_SKINS.filter((s) => save.unlockedSkins.includes(s.id));
  const trimmed = name.trim();
  const valid = trimmed.length >= 2;

  const confirm = () => {
    if (!valid) return;
    uiConfirm();
    onSave({ playerName: trimmed, playerProvince: province, photoBg: bg, selectedSkinId: skinId, passportCreated: true });
    onClose();
  };

  // En «create», cerrar equivale a «Luego»: no se vuelve a preguntar al iniciar.
  const dismiss = () => {
    if (mode === 'create') onSave({ playerName: save.playerName, playerProvince: save.playerProvince, photoBg: save.photoBg, selectedSkinId: save.selectedSkinId, passportCreated: true });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={dismiss}
      title={mode === 'create' ? 'Crea tu pasaporte' : 'Editar pasaporte'}
      icon={IdCard}
      size="lg"
    >
      <form
        className="pps"
        onSubmit={(e) => {
          e.preventDefault();
          confirm();
        }}
      >
        {/* Vista previa, fondo y botones */}
        <div className="pps-side">
          <div className="pps-preview" aria-hidden="true">
            <div className="pps-preview-head">
              <span>República del Ecuador</span>
              <span className="pps-preview-flag" />
            </div>
            <div className="pps-preview-body">
              <div className="pp-photo">
                <PassportPhoto skin={skin} bg={bg} />
              </div>
              <div className="min-w-0">
                <p className="pps-preview-label">Nombre</p>
                <p className={`pps-preview-name ${trimmed ? '' : 'is-empty'}`}>{trimmed || 'Tu nombre aquí'}</p>
                <p className="pps-preview-label">Provincia</p>
                <p className="pps-preview-value">{province}</p>
                <p className="pps-preview-label">Traje</p>
                <p className="pps-preview-value">{skin.name}</p>
              </div>
            </div>
            <p className="pps-preview-sign">{trimmed || '…'}</p>
          </div>
          <p className="pps-label">Fondo de la foto</p>
          <div className="pps-bgs" role="radiogroup" aria-label="Fondo de la foto">
            {PHOTO_BACKGROUNDS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={c === bg}
                aria-label={`Fondo ${c}`}
                className="pps-bg"
                style={{ background: c }}
                onClick={() => {
                  uiTick();
                  setBg(c);
                }}
              >
                {c === bg && <Check className="w-4 h-4" aria-hidden="true" />}
              </button>
            ))}
          </div>
        </div>

        {/* Formulario */}
        <div className="pps-form">
          <label htmlFor={nameId} className="pps-label">
            ¿Cómo te llamas?
          </label>
          <div className="pps-input-wrap">
            <input
              id={nameId}
              className="pps-input"
              value={name}
              onChange={(e) => setName(cleanPlayerName(e.target.value))}
              maxLength={PLAYER_NAME_MAX}
              placeholder="Escribe tu nombre"
              autoComplete="nickname"
              enterKeyHint="done"
              spellCheck={false}
            />
            <span className="pps-count">
              {name.length}/{PLAYER_NAME_MAX}
            </span>
          </div>

          <label htmlFor={provinceId} className="pps-label">
            Provincia de origen
          </label>
          <select
            id={provinceId}
            className="pps-input pps-select"
            value={province}
            onChange={(e) => {
              uiTick();
              setProvince(e.target.value);
            }}
          >
            {ECUADOR_PROVINCES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <p className="pps-label">Tu look para la foto</p>
          <div className="pps-skins" role="radiogroup" aria-label="Traje para la foto">
            {ownedSkins.map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={s.id === skinId}
                aria-label={s.name}
                className="pps-skin"
                onClick={() => {
                  uiTick();
                  setSkinId(s.id);
                }}
              >
                <PassportPhoto skin={s} bg={bg} />
              </button>
            ))}
          </div>

          <div className="pps-actions">
            {mode === 'create' && (
              <Button variant="dark" size="sm" type="button" onClick={dismiss}>
                Luego
              </Button>
            )}
            <Button variant="primary" size="sm" type="submit" icon={Check} disabled={!valid}>
              {mode === 'create' ? '¡Sellar pasaporte!' : 'Guardar'}
            </Button>
          </div>
          {!valid && <p className="pps-hint">Escribe al menos 2 letras.</p>}
        </div>
      </form>
    </Modal>
  );
}
