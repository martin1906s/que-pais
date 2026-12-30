import { useCallback, useMemo, type MutableRefObject } from 'react';
import type { CarondeletEngine } from '../game/engine/CarondeletEngine';
import type { RadioStationId } from '../game/radio';
import type {
  OnomatopoeiaSfx,
  PetId,
  PoliticalChoice,
  PostcardPose,
  QuickEmoteId,
  SaveProgress,
  ShopUpgradeId,
  VehicleGear,
  VenueTheme,
} from '../game/types';

export function useEngineActions(
  engineRef: MutableRefObject<CarondeletEngine | null>,
  saveRef: MutableRefObject<SaveProgress>,
) {
  const clearInputs = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setVirtualJoystick(0, 0);
    engine.setInteractHeld(false);
    engine.setVehicleInput('gas', false);
    engine.setVehicleInput('brake', false);
    (engine as unknown as { clearInputs?: () => void }).clearInputs?.();
  }, [engineRef]);

  return useMemo(
    () => ({
      clearInputs,
      resume: () => engineRef.current?.setPaused(false),
      pause: () => engineRef.current?.setPaused(true),
      dismissDialogue: () => engineRef.current?.dismissDialogue(),
      selectChoice: (choice: PoliticalChoice) => engineRef.current?.selectPoliticalChoice(choice),
      interact: () => engineRef.current?.triggerInteractOrDenuncia(),
      interactHeld: (held: boolean) => engineRef.current?.setInteractHeld(held),
      joystick: (x: number, y: number) => engineRef.current?.setVirtualJoystick(x, y),
      jump: () => engineRef.current?.triggerJump(),
      dash: () => engineRef.current?.triggerDash(),
      tapTiming: () => engineRef.current?.tapTimingGame(),
      ultimate: () => engineRef.current?.triggerUltimate(),
      skipCutscene: () => engineRef.current?.skipCutscene(),
      fastTravel: (venue: VenueTheme) => engineRef.current?.fastTravel(venue),
      toggleFreeRoamVehicle: () => engineRef.current?.toggleFreeRoamVehicle(),
      selectVehicle: (
        vehicle: 'foot' | 'bike' | 'kart' | 'taxi' | 'bus' | 'pickup' | 'moto' | 'helicopter' | 'boat',
      ) => engineRef.current?.setFreeRoamVehicle(vehicle),
      boardVehicle: () => engineRef.current?.boardNearbyVehicle(),
      greetPed: () => engineRef.current?.greetNearbyPed(),
      provokePed: () => engineRef.current?.provokeNearbyPed(),
      nextRadio: () => engineRef.current?.nextRadioStation(),
      skipRadioSong: (step: 1 | -1) => engineRef.current?.skipRadioSong(step),
      selectRadio: (station: RadioStationId) => engineRef.current?.setRadioStation(station),
      cycleTime: () => engineRef.current?.cycleTimeOfDay(),
      startGig: (kind: 'taxi' | 'delivery' | 'race' | 'bus_route' | 'photo_quest') =>
        engineRef.current?.startStreetGig(kind),
      useStall: () => engineRef.current?.useNearbyStall(),
      useAttraction: () => engineRef.current?.triggerNearbyAttraction(),
      useChaos: () => engineRef.current?.triggerChaosAction(saveRef.current.playerName),
      useTransit: () => engineRef.current?.triggerTransitAction(),
      toggleCinematic: () => engineRef.current?.toggleCinematicCam(),
      togglePhotoPro: () => engineRef.current?.togglePhotoMode(),
      adjustPhotoCam: (dy: number, dp: number, dd: number) => engineRef.current?.adjustPhotoCamera(dy, dp, dd),
      capturePhotoPro: (filterCss: string) => {
        const url = engineRef.current?.capturePhotoDataUrl(filterCss);
        if (!url) return;
        const a = document.createElement('a');
        a.href = url;
        a.download = `cronicas-ecuador-${Date.now()}.png`;
        a.click();
      },
      startStreetRace: (id: 'panecillo' | 'malecon' | 'cotopaxi') => engineRef.current?.startStreetRace(id),
      cancelStreetRace: () => engineRef.current?.cancelStreetRace(),
      startSoapboxRace: () => engineRef.current?.startSoapboxRace(),
      cancelSoapboxRace: () => engineRef.current?.cancelSoapboxRace(),
      setPhoneOpen: (open: boolean) => engineRef.current?.setPhoneOpen(open),
      revealCoders: () => engineRef.current?.triggerCodersReveal(),
      selectEvent: (ev: 'none' | 'carnaval' | 'apagon' | 'ano_viejo') => engineRef.current?.setEcuadorEvent(ev),
      secretCode: (code: string) => engineRef.current?.applySecretCode(code),
      tuneVehicle: (patch: { paintHex?: number; neonHex?: number | null; spoiler?: boolean }) =>
        engineRef.current?.tuneCurrentVehicle(patch),
      launchFirework: () => engineRef.current?.launchTricolorFirework(),
      sprayFoam: () => engineRef.current?.sprayCarnavalFoam(),
      photoTaken: () => engineRef.current?.notifyPhotoTaken(),
      vehicleInput: (kind: 'gas' | 'brake', held: boolean) => engineRef.current?.setVehicleInput(kind, held),
      setVehicleGear: (gear: VehicleGear) => engineRef.current?.setVehicleGear(gear),
      vehicleHorn: () => engineRef.current?.triggerVehicleHorn(),
      exitVehicle: () => engineRef.current?.exitFreeRoamVehicle(),
      toggleCamera: () => engineRef.current?.toggleCameraMode(),
      rotateCamera: (dx: number, dy: number) => engineRef.current?.rotateFirstPerson(dx, dy),
      previewSkin: (skinId: string | null) => engineRef.current?.previewSkin(skinId),
      previewPet: (petId: PetId) => engineRef.current?.setPet(petId),
      previewUpgrade: (upgradeId: ShopUpgradeId | null) => engineRef.current?.previewUpgrade(upgradeId),
      protestAction: (slot: 1 | 2 | 3) => engineRef.current?.triggerProtestAction(slot),
      playSfx: (sfx: OnomatopoeiaSfx) => engineRef.current?.playOnomatopoeia(sfx),
      ecuavoleyAssist: () => engineRef.current?.triggerEcuavoleyAssist(),
      ecuavoleyAttack: (isSpike: boolean) => engineRef.current?.triggerEcuavoleyAttack(isSpike),
      kartAction: (kind: 'turbo' | 'brake' | 'shove') => engineRef.current?.triggerKartAction(kind),
      setPostcardPose: (pose: PostcardPose | null) => engineRef.current?.setPostcardPose(pose),
      quickEmote: (emote: QuickEmoteId) => engineRef.current?.triggerQuickEmote(emote),
    }),
    [engineRef, saveRef, clearInputs],
  );
}
