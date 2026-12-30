import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import * as THREE from 'three';
import { ambientDrivingAudio } from './ambientDrivingAudio';
import { clipRecorder } from './clipRecorder';
import { EMOTE_WHEEL_OPTIONS } from '../components/EmoteWheelModal';
import { OpenWorldAttractions } from './engine/openWorldAttractions';
import { OpenWorldChaos, SECRET_CODES } from './engine/openWorldChaos';
import { evaluateDayNight } from './engine/openWorldDayNight';
import { OpenWorldGps } from './engine/openWorldGps';
import { OpenWorldSky } from './engine/openWorldSky';
import { OpenWorldStallsAndLights, STREET_STALLS } from './engine/openWorldStalls';
import { roadDistance, rectDistance, terrainHeight } from './engine/openWorldTerrain';
import { WORLD_VENUES } from './engine/openWorldLayout';
import { applyVehicleTuning, buildEcuadorVehicleMesh, getVehicleDisplayName, OpenWorldTraffic, TRAFFIC_INTERSECTIONS } from './engine/openWorldTraffic';
import {
  getMetroStationYaw,
  isInsideMetroCutout,
  isInsideMetroFootprint,
  isNearMetroStation,
  isNearMetroSubterranean,
  METRO_NORTH_STRAIGHT,
  METRO_SOUTH_STRAIGHT,
  METRO_STATIONS,
  METRO_TUNNEL_DEPTH,
  normalizeGlbToGround,
  OpenWorldTransit,
  sampleMetroHermite,
  sampleMetroRoute,
  TROLE_STOPS,
} from './engine/openWorldTransit';
import { OpenWorldExtras, STREET_RACES, TECNICAR_GARAGE_POS } from './engine/openWorldExtras';
import { CASA_MUSEO_POS, CODERS_MONUMENT_POS, HISTORICAL_PLAQUES, OpenWorldLoreAndCoders } from './engine/openWorldLore';
import { OpenWorldSoapbox, SOAPBOX_CHECKPOINTS, SOAPBOX_START } from './engine/openWorldSoapbox';
import { computeCrashImpact, computeSlopeGrade, stepVehicleKinematics } from './engine/vehiclePhysics';
import { OpenWorldAtmosphere } from './engine/openWorldAtmosphere';
import { OpenWorldBirds } from './engine/openWorldBirds';
import { OpenWorldDestructibles } from './engine/openWorldDestructibles';
import { computeDynamicFov, OpenWorldGroundFx } from './engine/openWorldGroundFx';
import { setSettlementNightFactor } from './engine/openWorldSettlements';
import { OpenWorldOcean } from './engine/openWorldWaterShader';
import { OpenWorldUrbanDetails } from './engine/openWorldUrbanDetails';
import { disposeOwnedObject, markSharedAssets, markSharedTexture, refreshSharedTexturesForNewRenderer } from './engine/assetCache';
import { finalizeInstancedMeshes } from './engine/colonialPlaza';
import { ensureTriplanarUvs } from './engine/glbCharacter';
import { buildMetroStationRig } from './engine/metroStationMesh';
import { batchStaticMeshes, markDynamic } from './engine/staticBatch';
import { isTrappedInStructure, safeLandmarkGroundY, SafePositionTracker, sampleWalkableWithSeamTolerance } from './engine/structureSafety';
import type { LandmarkWalk } from './engine/glbLandmarks';
import { CockpitInterior } from './engine/cockpitInterior';
import { createInitialSuspensionState, stepChassisSuspension, VehicleVisualFx } from './engine/vehicleVisualFx';
import { setRoadWetness } from './engine/openWorldRoads';
import { OpenWorldWanted } from './engine/openWorldWanted';
import { GpuWeatherParticles } from './engine/gpuWeatherParticles';
import { MotionBlurOverlay } from './engine/motionBlurOverlay';
import { Mesher } from './engine/natureGeometry';
import { WeatherPuddles } from './engine/weatherPuddles';
import { ecuadorRadio, RADIO_STATIONS } from './radio';
import { getVoiceLineById, pickVoiceLine, VOICE_CATALOG } from './voiceCatalog';
import { computeSpatialMix } from './voiceEngine';

test('voice catalog covers all 4 Ecuador regions, chapa, driver, radio lines, and never repeats back-to-back', () => {
  assert.ok(VOICE_CATALOG.length >= 75);
  assert.equal(pickVoiceLine('hello', 'sierra').region, 'sierra');
  assert.equal(pickVoiceLine('hello', 'costa').region, 'costa');
  assert.equal(pickVoiceLine('hello', 'amazonia').region, 'amazonia');
  assert.equal(pickVoiceLine('hello', 'galapagos').region, 'galapagos');
  assert.equal(getVoiceLineById('chapa_alert_1')?.category, 'chapa');
  assert.equal(getVoiceLineById('radio_news_1')?.category, 'radio');

  // Verify shuffle-bag anti-repeat across 12 consecutive Sierra greetings
  let prevId = '';
  const seen = new Set<string>();
  for (let i = 0; i < 12; i++) {
    const line = pickVoiceLine('hello', 'sierra');
    assert.notEqual(line.id, prevId);
    seen.add(line.id);
    prevId = line.id;
  }
  assert.ok(seen.size >= 8);
});

test('3D spatial voice mix attenuates with distance and pans left/right', () => {
  const close = computeSpatialMix({ x: 0, z: 2 }, { x: 0, z: 0 }, 0);
  const far = computeSpatialMix({ x: 0, z: 40 }, { x: 0, z: 0 }, 0);
  const right = computeSpatialMix({ x: 10, z: 0 }, { x: 0, z: 0 }, 0);
  const left = computeSpatialMix({ x: -10, z: 0 }, { x: 0, z: 0 }, 0);

  assert.ok(close.gain > 0.8);
  assert.equal(far.gain, 0);
  assert.ok(right.pan > 0.5);
  assert.ok(left.pan < -0.5);
});

test('Ecuadorian radio cycles all stations including licensed MP3 and news', () => {
  assert.equal(RADIO_STATIONS.length, 6);
  const st1 = ecuadorRadio.setStation('exitos_fm');
  assert.equal(st1.stationId, 'exitos_fm');
  const st2 = ecuadorRadio.nextStation();
  assert.equal(st2.stationId, 'pasillos_fm');
  const off = ecuadorRadio.setStation('off');
  assert.equal(off.nowPlaying, 'Silencio');
});

test('Day/Night cycle transitions smoothly across dawn, day, sunset, and night', () => {
  const noon = evaluateDayNight(12, 'sierra', 0);
  const midnight = evaluateDayNight(0, 'sierra', 0);
  const dusk = evaluateDayNight(18, 'costa', 0);

  assert.equal(noon.label, 'Día');
  assert.ok(noon.nightFactor < 0.2);
  assert.equal(midnight.label, 'Noche');
  assert.ok(midnight.nightFactor > 0.8);
  assert.equal(dusk.label, 'Atardecer');
  assert.ok(noon.sunIntensity > midnight.sunIntensity);
});

test('Wanted Level (Chapa) escalates up to 3 stars and clears cleanly', () => {
  let lastStars = 0;
  const shadowTex = new THREE.CanvasTexture(new Uint8Array(4) as unknown as HTMLCanvasElement);
  const wanted = new OpenWorldWanted({
    shadowTex,
    walkable: () => 0,
    onWantedChange: (s) => {
      lastStars = s;
    },
  });

  wanted.addHeat(1, '¡Relajo en la calle!');
  assert.equal(wanted.getStars(), 1);
  assert.equal(lastStars, 1);

  wanted.addHeat(2, '¡Choque!');
  assert.equal(wanted.getStars(), 3);

  wanted.addHeat(2, 'Extra');
  assert.equal(wanted.getStars(), 3);

  wanted.clear();
  assert.equal(wanted.getStars(), 0);
  wanted.dispose();
});

test('Ecuadorian traffic builds all 4 vehicle archetypes and updates cleanly', () => {
  for (const kind of ['taxi', 'bus', 'pickup', 'moto'] as const) {
    const { root } = buildEcuadorVehicleMesh(kind);
    assert.ok(root.children.length > 2);
    assert.ok(getVehicleDisplayName(kind).length > 3);
  }

  const traffic = new OpenWorldTraffic({
    groundY: () => 0,
    lowPower: true,
  });
  traffic.setNightFactor(0.9);
  for (let i = 0; i < 10; i++) {
    traffic.update(0.2, new THREE.Vector3(0, 0, 36), 0, 0);
  }
  assert.ok(traffic.stats().active >= 0);
  traffic.dispose();
});

test('Infinito button on TitleScreen launches Free Roam (paseo libre), not wave chapter', () => {
  const appSrc = readFileSync(join(process.cwd(), 'src', 'App.tsx'), 'utf8');
  const pauseSrc = readFileSync(join(process.cwd(), 'src', 'components', 'PauseMenu.tsx'), 'utf8');
  assert.ok(appSrc.includes('onStartEndless={handleStartFreeRoam}'));
  const engineSrc = readFileSync(join(process.cwd(), 'src', 'game', 'engine', 'CarondeletEngine.ts'), 'utf8');
  assert.ok(engineSrc.includes('private storyRunActive = false;'));
  assert.ok(engineSrc.includes('this.storyRunActive &&'));
  assert.ok(engineSrc.includes("if (code === 'KeyH' && !e.repeat && this.phase === 'playing' && !this.isFreeRoam && this.isStoryRun())"));
  assert.ok(engineSrc.includes("if (code === 'KeyC' && !e.repeat && this.phase === 'playing' && !this.activeDialogue && !this.isFreeRoam && this.isStoryRun())"));
  assert.ok(appSrc.includes('if (hud.isFreeRoam) {\n      setSummaryEraId(null);') || appSrc.includes('if (hud.isFreeRoam) {\r\n      setSummaryEraId(null);'));
  assert.ok(appSrc.includes("if (phaseRef.current !== 'episodes' && !engineRef.current?.isStoryRun()) return;"));
  assert.ok(appSrc.includes("hud.isFreeRoam || (phase !== 'episodes' && !engineRef.current?.isStoryRun()) ? null : summaryEraId"));
  assert.ok(pauseSrc.includes('{!isFreeRoam && <Tool icon={BookOpen} label="Resumen"'));
});

test('OpenWorldSky renders dome + stars at night and disposes cleanly', () => {
  const sky = new OpenWorldSky();
  const horizon = new THREE.Color(0x0d1834);
  sky.update(10, 20, 23, 1.0, horizon, false);
  assert.equal(sky.group.position.x, 10);
  assert.equal(sky.group.position.z, 20);
  sky.update(10, 20, 12, 0.0, horizon, false);
  sky.dispose();
});

test('OpenWorldGps, street huecas/workshops, traffic lights, and driving audio work cleanly', () => {
  const gps = new OpenWorldGps();
  gps.setTarget(120, -40);
  gps.update(0, 0, 0, 1.5, () => 0);
  gps.clear();
  gps.dispose();

  assert.ok(STREET_STALLS.some((s) => s.kind === 'food'));
  assert.ok(STREET_STALLS.some((s) => s.kind === 'workshop'));
  const stalls = new OpenWorldStallsAndLights(() => 0);
  stalls.setNightFactor(0.9);
  assert.equal(stalls.findNearbyStall(-16, 22)?.id, 'quito_hornado');
  for (const s of STREET_STALLS) {
    assert.ok(roadDistance(s.x, s.z) >= 8, `Stall ${s.id} is too close to road: ${roadDistance(s.x, s.z)}m`);
  }
  stalls.dispose();

  assert.ok(TRAFFIC_INTERSECTIONS.length >= 5);
  ambientDrivingAudio.update({
    vehicle: 'taxi',
    speedMps: 18,
    drifting: true,
    wantedStars: 2,
    region: 'sierra',
    raining: false,
    elapsed: 3.2,
  });
  ambientDrivingAudio.stop();
});

test('Ecuadorian attractions (Chiva, Train, Equator, Swing, Monigotes, Market) and 8-emote wheel work cleanly', () => {
  assert.equal(EMOTE_WHEEL_OPTIONS.length, 8);

  const attr = new OpenWorldAttractions(() => 0);
  attr.update(0.2, 2.0, 90, -310, 8, 8);
  assert.equal(attr.isNearEquator(20, -592), true);
  assert.equal(attr.findPrompt(20, -592)?.kind, 'equator_egg');
  assert.equal(attr.findPrompt(214, 938)?.kind, 'swing');
  assert.equal(attr.findPrompt(18, 24)?.kind, 'market');
  assert.equal(attr.burnMonigote('monigote_quito'), true);
  assert.equal(attr.burnMonigote('monigote_quito'), false);
  attr.resetMonigotes();
  assert.equal(attr.burnMonigote('monigote_quito'), true);
  attr.dispose();

  ecuadorRadio.setStation('noticias_fm');
  ecuadorRadio.announceLiveEvent('¡La Chiva Fiestera recorre Quito!');
  assert.equal(ecuadorRadio.getState().nowPlaying, '¡La Chiva Fiestera recorre Quito!');
});

test('OpenWorldChaos secret codes, EcuTok viral live, Legends, Eruption, and Billboards work cleanly', () => {
  assert.ok(SECRET_CODES['5931']);

  const chaos = new OpenWorldChaos(() => 0);
  assert.equal(chaos.applySecretCode('5931').ok, true);
  assert.equal(chaos.cheats.lunarGravity, true);
  assert.equal(chaos.applySecretCode('5932').ok, true);
  assert.equal(chaos.cheats.crazyTraffic, true);
  assert.equal(chaos.applySecretCode('5935').ok, true);
  assert.ok(chaos.disasterTimer > 0);
  assert.equal(chaos.getViralState().live, true);

  assert.equal(chaos.hijackBillboard('billboard_quito', 'Martin'), true);
  assert.equal(chaos.findPrompt(0, -24, 12)?.kind, 'billboard');
  assert.equal(chaos.findPrompt(10, -12, 1.5)?.kind, 'cantuna');
  chaos.startDanceDuel(0, 0, 0);
  chaos.update(0.2, 2.0, 0, 0, 1.0);

  assert.equal(chaos.applySecretCode('5930').ok, true);
  assert.equal(chaos.cheats.lunarGravity, false);
  chaos.dispose();
});

test('Helicopter, Speedboat, 3D Vehicle Tuning, and ClipRecorder initialize cleanly', () => {
  const heli = buildEcuadorVehicleMesh('helicopter');
  assert.ok(heli.root.getObjectByName('HELI_ROTOR') !== undefined);
  const boat = buildEcuadorVehicleMesh('boat');
  assert.ok(boat.root.children.length > 4);
  const taxi = buildEcuadorVehicleMesh('taxi');
  applyVehicleTuning(taxi.root, { paintHex: 0x0ea5e9, neonHex: 0x38bdf8, spoiler: true });
  assert.ok(taxi.root.getObjectByName('VEHICLE_NEON') !== undefined);
  assert.ok(taxi.root.getObjectByName('VEHICLE_SPOILER') !== undefined);
  assert.equal(clipRecorder.getState().recording, false);
  assert.equal(clipRecorder.getState().remainingSec, 15);
});

test('Metro de Quito (subterranean), Articulated Trolebus corridor, Panamericana Toll Booths, and Banda de Pueblo parade work cleanly', () => {
  assert.equal(METRO_STATIONS.length, 5);
  assert.equal(TROLE_STOPS.length, 5);
  // Every Metro station (full pavilion + back-deck footprint), Trolebús stop, and TecniCar garage MUST sit off roads & venues!
  for (let i = 0; i < METRO_STATIONS.length; i++) {
    const st = METRO_STATIONS[i];
    const yaw = getMetroStationYaw(i);
    assert.ok(roadDistance(st.x, st.z) >= 12.0, `Metro station ${st.name} sits too close to road`);
    for (let lx = -10; lx <= 10; lx += 2) {
      for (let lz = -14; lz <= 5; lz += 2) {
        const wx = st.x + lx * Math.cos(yaw) + lz * Math.sin(yaw);
        const wz = st.z - lx * Math.sin(yaw) + lz * Math.cos(yaw);
        assert.ok(roadDistance(wx, wz) >= 10.0, `Metro pavilion ${st.name} overlaps road at (${wx.toFixed(1)}, ${wz.toFixed(1)})`);
        for (const v of WORLD_VENUES) {
          if (v.id === 'taller_guayasamin_1950') continue;
          assert.ok(rectDistance(wx, wz, v) >= 10.0, `Metro pavilion ${st.name} overlaps venue ${v.id}`);
        }
      }
    }
    for (let lx = -9; lx <= 9; lx += 2) {
      for (let lz = -30; lz <= 5; lz += 2) {
        const wx = st.x + lx * Math.cos(yaw) + lz * Math.sin(yaw);
        const wz = st.z - lx * Math.sin(yaw) + lz * Math.cos(yaw);
        assert.ok(roadDistance(wx, wz) >= 10.0, `Metro back-deck ${st.name} overlaps road at (${wx.toFixed(1)}, ${wz.toFixed(1)})`);
      }
    }
  }
  for (const stop of TROLE_STOPS) {
    assert.ok(roadDistance(stop.x, stop.z) >= 8.0, `Trole stop ${stop.name} sits too close to road`);
  }
  assert.ok(roadDistance(TECNICAR_GARAGE_POS.x, TECNICAR_GARAGE_POS.z) >= 10.0, 'TecniCar garage sits in road');
  const transit = new OpenWorldTransit(() => 0);
  // Terrain cutout hole opens ONLY inside the pavilion stairwell (not under the flush backDeck!)
  const sfIdx = METRO_STATIONS.findIndex((s) => s.id === 'san_francisco');
  const sf = METRO_STATIONS[sfIdx];
  const sfYaw = getMetroStationYaw(sfIdx);
  const toWorld = (lx: number, lz: number) => ({
    x: sf.x + lx * Math.cos(sfYaw) + lz * Math.sin(sfYaw),
    z: sf.z - lx * Math.sin(sfYaw) + lz * Math.cos(sfYaw),
  });
  const stairOpen = toWorld(0, -6.0);
  const backDeckPt = toWorld(0, -20.0);
  assert.equal(isInsideMetroCutout(stairOpen.x, stairOpen.z), true);
  assert.equal(isInsideMetroCutout(backDeckPt.x, backDeckPt.z), false);
  assert.equal(isInsideMetroFootprint(backDeckPt.x, backDeckPt.z), true);
  assert.equal(isInsideMetroFootprint(sf.x + 40, sf.z + 40), false);
  assert.equal(isNearMetroStation(sf.x, sf.z, 11.5), true);
  assert.equal(transit.findPrompt(sf.x, sf.z)?.kind, 'metro_enter');
  const stairEntryTop = toWorld(0, -1.5);
  const stairEntryMid = toWorld(0, -8.0);
  assert.equal(transit.findSurfaceStairwell(stairEntryTop.x, stairEntryTop.z)?.id, 'san_francisco');
  assert.equal(transit.findSurfaceStairwell(stairEntryMid.x, stairEntryMid.z)?.id, 'san_francisco');
  const plat = transit.enterMetroStation('san_francisco');
  assert.ok(plat !== null, 'enterMetroStation should return underground platform spawn');
  assert.ok(plat!.y < -14.0, 'underground platform should sit at real-scale subterranean depth');
  assert.ok(transit.metroPlatformStandAt('san_francisco', plat!.x, plat!.z) !== null);
  assert.equal(transit.findPrompt(plat!.x, plat!.z, 'san_francisco'), null, 'boarding is physical walk-in with no teleport button');
  // Advance slightly so dwell moves inside the open-door window (after arrival braking settles)
  transit.update(0.5, 0.5, plat!.x, plat!.z, 0, undefined, 0);
  assert.equal(transit.isMetroDoorsOpenAt('san_francisco'), true);
  assert.equal(transit.isMetroStoppedAtStation()?.id, 'san_francisco');
  const doorWorldX = sf.x + (-4.6) * Math.cos(sfYaw) + (-59.0) * Math.sin(sfYaw);
  const doorWorldZ = sf.z - (-4.6) * Math.sin(sfYaw) + (-59.0) * Math.cos(sfYaw);
  assert.equal(transit.isSteppingIntoOpenMetroTrain('san_francisco', doorWorldX, doorWorldZ), true);
  assert.equal(transit.isSteppingIntoOpenMetroTrain('san_francisco', plat!.x, plat!.z), false);
  // Tarjeta Ciudad turnstile validates once per station entry
  const gateWorldX = sf.x + 0 * Math.cos(sfYaw) + (-33.0) * Math.sin(sfYaw);
  const gateWorldZ = sf.z - 0 * Math.sin(sfYaw) + (-33.0) * Math.cos(sfYaw);
  assert.equal(transit.checkTurnstilePass('san_francisco', gateWorldX, gateWorldZ), true);
  assert.equal(transit.checkTurnstilePass('san_francisco', gateWorldX, gateWorldZ), false);
  // Cabin coordinates & open-door exit check while stopped vs moving
  const cabPos = transit.getMetroCabinWorldPos(0.2, 2.5);
  assert.ok(Number.isFinite(cabPos.x) && Number.isFinite(cabPos.y) && Number.isFinite(cabPos.z));
  assert.equal(transit.isSteppingOutOfOpenMetroTrain(0.1), null);
  assert.equal(transit.isSteppingOutOfOpenMetroTrain(0.85)?.id, 'san_francisco');
  const downEscX = sf.x + 3.0 * Math.cos(sfYaw) + (-10.0) * Math.sin(sfYaw);
  const downEscZ = sf.z - 3.0 * Math.sin(sfYaw) + (-10.0) * Math.cos(sfYaw);
  assert.ok(transit.getMetroEscalatorAssist('san_francisco', downEscX, downEscZ) !== null);
  const upEscX = sf.x + (-3.0) * Math.cos(sfYaw) + (-10.0) * Math.sin(sfYaw);
  const upEscZ = sf.z - (-3.0) * Math.sin(sfYaw) + (-10.0) * Math.cos(sfYaw);
  assert.ok(transit.getMetroEscalatorAssist('san_francisco', upEscX, upEscZ) !== null);
  const next = transit.boardMetroAt('san_francisco');
  assert.equal(next.id, 'la_carolina');
  assert.equal(transit.metroY, METRO_TUNNEL_DEPTH);
  // Accelerate smoothly once doors close
  for (let i = 0; i < 6; i++) {
    transit.update(0.2, 1 + i * 0.2, 0, 0, 0, undefined, 0);
  }
  assert.ok(transit.metroSpeed > 0, 'Metro should accelerate smoothly along S-curve profile');
  transit.resetSession();
  assert.equal(transit.metroSpeed, 0);
  assert.equal(transit.metroStationIdx, 2);

  assert.equal(transit.payToll('toll_sur'), true);
  assert.equal(transit.payToll('toll_sur'), false);

  // Flying 25m above a Panamericana toll booth in a helicopter must NOT smash the road barrier!
  let airborneSmash = '';
  transit.update(0.2, 2.0, -420, 740, 22, (name) => {
    airborneSmash = name;
  }, 25);
  assert.equal(airborneSmash, '');

  let smashed = '';
  transit.update(0.2, 2.0, -420, 740, 18, (name) => {
    smashed = name;
  }, 0);
  assert.ok(smashed.includes('Guayaquil'));
  assert.equal(transit.claimParadeBonus(), true);
  transit.dispose();
});

test('TecniCar 593 garage, timed 3D Street Races, and night lighting work cleanly', () => {
  assert.equal(STREET_RACES.length, 3);
  const extras = new OpenWorldExtras(() => 0);
  assert.equal(extras.isNearGarage(TECNICAR_GARAGE_POS.x, TECNICAR_GARAGE_POS.z), true);
  assert.equal(extras.isNearGarage(500, 500), false);

  const started = extras.startRace('panecillo');
  assert.ok(started !== null);
  assert.equal(extras.getActiveRaceHud()?.checkpointIdx, 0);

  let finishedId = '';
  for (const [cx, cz] of STREET_RACES[0].checkpoints) {
    extras.update(0.5, 2.0, 21.5, cx, 0, cz, 0, true, undefined, (race) => {
      finishedId = race.id;
    });
  }
  assert.equal(finishedId, 'panecillo');
  assert.equal(extras.getActiveRaceHud(), null);
  extras.dispose();
});

test('Historical plaques across Ecuador and 3 Monument Coders Easter Egg work cleanly', () => {
  assert.ok(HISTORICAL_PLAQUES.length >= 12);
  const lore = new OpenWorldLoreAndCoders(() => 0);
  assert.equal(lore.findNearbyPlaque(158, -10)?.id, 'lore_cuadro_taller');
  assert.equal(lore.isInsideCasaMuseo(CASA_MUSEO_POS.x, CASA_MUSEO_POS.z), true);
  assert.equal(lore.isInsideCasaMuseo(CASA_MUSEO_POS.x + 25, CASA_MUSEO_POS.z), false);
  // Open 4.2m front doorway facing Basílica allows walking in; side/back walls block entry
  assert.equal(lore.blockedByCasaMuseoWall(CASA_MUSEO_POS.x, CASA_MUSEO_POS.z - 9.0), false);
  assert.equal(lore.blockedByCasaMuseoWall(CASA_MUSEO_POS.x + 12.0, CASA_MUSEO_POS.z), true);
  assert.equal(lore.blockedByCasaMuseoWall(CASA_MUSEO_POS.x, CASA_MUSEO_POS.z + 9.0), true);
  assert.equal(lore.findNearbyPlaque(-18, 18)?.id, 'lore_metro');
  assert.equal(lore.isNearCoders(CODERS_MONUMENT_POS.x, CODERS_MONUMENT_POS.z), true);
  assert.equal(lore.triggerCodersReveal(), true);
  assert.equal(lore.isCodersRevealing(), true);
  lore.update(0.5, 1.0);
  lore.dispose();
});

test('Bajada Extrema en Coches de Madera (Fiestas de Quito downhill race) works cleanly', () => {
  const sb = new OpenWorldSoapbox(() => 0);
  assert.equal(sb.isNearStart(SOAPBOX_START.x, SOAPBOX_START.z), true);
  sb.start();
  assert.equal(sb.isActive(), true);
  let finishedPos = 0;
  for (const [cx, cz] of SOAPBOX_CHECKPOINTS) {
    sb.update(0.5, 2.0, cx, cz, {
      onFinish: (res) => {
        finishedPos = res.position;
      },
    });
  }
  assert.ok(finishedPos >= 1 && finishedPos <= 4);
  assert.equal(sb.isActive(), false);
  sb.dispose();
});

test('Vehicle physics: steering never auto-accelerates, slopes affect speed, rain lowers grip, crashes deal damage', () => {
  // 1) Turning wheel with gas=false must NOT accelerate
  const idle = stepVehicleKinematics(
    { driveSpeed: 0, driveHeading: 0, vx: 0, vz: 0 },
    { vehicle: 'taxi', walkSpeed: 8.4, gas: false, brake: false, turbo: false, steerInput: 1, slopeGrade: 0, raining: false, health: 100 },
    0.5,
  );
  assert.equal(idle.driveSpeed, 0);

  // 2) Downhill slope accelerates a coasting wooden kart naturally
  const downhill = stepVehicleKinematics(
    { driveSpeed: 2, driveHeading: 0, vx: 0, vz: 2 },
    { vehicle: 'kart', walkSpeed: 8.4, gas: false, brake: false, turbo: false, steerInput: 0, slopeGrade: -0.25, raining: false, health: 100 },
    0.5,
  );
  assert.ok(downhill.driveSpeed > 3.5);

  // 3) Slope grade sampling returns positive uphill & negative pitch
  const slope = computeSlopeGrade((_x, z) => z * 0.2, 0, 0, 0, 1.5);
  assert.ok(slope.grade > 0.15 && slope.pitchRad < -0.15);

  // 4) High-speed wall crash returns proportional damage & rebound
  const hit = computeCrashImpact(24, 2);
  assert.equal(hit.heavy, true);
  assert.ok(hit.damage > 0 && hit.reboundSpeed < 0);

  // 5) Ground police officers must NOT spawn floating OR bust the player while hovering in mid-air at y=20!
  let bustedInAir = false;
  const wantedAir = new OpenWorldWanted({
    shadowTex: new THREE.CanvasTexture({} as HTMLCanvasElement),
    walkable: () => 0,
    groundY: () => 0,
    onBusted: () => {
      bustedInAir = true;
    },
  });
  wantedAir.addHeat(3, 'Vuelo en helicóptero', { x: 0, z: 0 });
  // Hover at y=20 directly above ground with speed=0 -> must NEVER spawn floating cops or bust!
  for (let i = 0; i < 10; i++) {
    wantedAir.update(0.25, 1.0 + i * 0.25, new THREE.Vector3(0, 20, 0), 0, 0);
  }
  assert.equal(wantedAir.getUnitPositions().length, 0);
  assert.equal(bustedInAir, false);
  wantedAir.dispose();
});

test('Realism pillars: PBR atmosphere wetness, instanced urban details, vehicle suspension FX & regional audio', () => {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xbcd9f2, 0.0022);

  // 1) Atmosphere + Wet PBR road material
  const roadMat = new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0.04 });
  const fakeRoad = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), roadMat);
  const atmo = new OpenWorldAtmosphere(scene);
  const rainyDn = { ...evaluateDayNight(16, 'sierra', 2), raining: true };
  for (let i = 0; i < 160; i++) {
    atmo.update(0.05, rainyDn, 'sierra', new THREE.Vector3(0, 5, 0), fakeRoad);
  }
  assert.ok(atmo.getWetness() > 0.7, 'Road should become wet during rain');
  assert.ok(roadMat.roughness < 0.45, 'Wet road roughness should drop for specular reflections');
  setRoadWetness(fakeRoad, 0);
  assert.ok(roadMat.roughness > 0.8, 'Dry road roughness should restore');
  atmo.dispose();

  // 2) Instanced Urban Details (crosswalks, streetlamps, benches, trees)
  const urban = new OpenWorldUrbanDetails(scene);
  assert.ok(urban.getPropCount() > 100, 'Should place rich urban street details');
  urban.update(0.016, 12.5, 0.9, true);
  urban.dispose();

  // 3) Vehicle suspension dynamics & pooled skid/exhaust FX
  const fx = new VehicleVisualFx(scene);
  let susp = createInitialSuspensionState();
  susp = stepChassisSuspension(
    susp,
    { x: 0, y: 0, z: 0, heading: 0, speed: 18, steerInput: 1, throttleInput: 0, braking: true, surface: 'asphalt', raining: true, active: true },
    0.1,
  );
  assert.ok(susp.pitchRad > 0, 'Hard braking should pitch nose forward');
  assert.ok(Math.abs(susp.rollRad) > 0, 'High-speed turning should produce body roll');
  assert.ok(susp.brakeGlow > 0.5, 'Braking should illuminate brake lights');
  fx.update(0.05, { x: 0, y: 0, z: 0, heading: 0, speed: 18, steerInput: 1, throttleInput: 0, braking: true, surface: 'asphalt', raining: true, active: true });
  fx.dispose();

  // 4) Regional & subway 3D soundscape + 4-gear engine (safe headless)
  ambientDrivingAudio.updateEnvironment({ region: 'sierra', raining: true, inVehicle: true, firstPerson: true, inSubway: false, speed: 15, dt: 0.05 });
  ambientDrivingAudio.updateEnvironment({ region: 'sierra', raining: false, inVehicle: false, firstPerson: true, inSubway: true, speed: 22, dt: 0.05 });
  ambientDrivingAudio.update({ vehicle: 'taxi', speedMps: 24, drifting: false, skidIntensity: 0.8, wantedStars: 0, region: 'costa', raining: false, elapsed: 4 });
  assert.ok(ambientDrivingAudio.getCurrentGear() >= 1 && ambientDrivingAudio.getCurrentGear() <= 4);
  ambientDrivingAudio.stop();
});

test('Extreme realism: GLSL ocean, interactive 3D cockpit wipers/charm, destructible hydrants & Plaza Grande pigeons', () => {
  const scene = new THREE.Scene();

  // 1) Realistic GLSL Ocean shader
  const ocean = new OpenWorldOcean();
  const dn = evaluateDayNight(17.5, 'costa', 0);
  ocean.update(12.3, dn, 100, 200, 14, 0.0018);
  assert.ok(ocean.material instanceof THREE.ShaderMaterial);
  ocean.dispose();

  // 2) Interactive 3D Cockpit (wipers sweep in rain, mirror charm swings on steer)
  const cockpit = new CockpitInterior();
  for (let i = 0; i < 20; i++) {
    cockpit.update(0.05, i * 0.05, {
      speedMps: 20,
      gear: 3,
      steerInput: 0.9,
      braking: false,
      nightFactor: 0.8,
      raining: true,
      visible: true,
    });
  }
  assert.ok(cockpit.getWiperAngle() > 0.05, 'Wipers should sweep during rain');
  assert.ok(Math.abs(cockpit.getCharmAngle()) > 0.02, 'Ecuador mirror charm should swing on turn');
  cockpit.dispose();

  // 3) Reactive Destructibles (sidewalk props & hydrant geysers)
  const dest = new OpenWorldDestructibles(scene);
  assert.ok(dest.getPropCount() >= 40, 'Should place interactive destructible props');
  dest.update(0.05, 0, 14, 0, 15, 0, true);
  dest.dispose();

  // 4) Living Sky Fauna (Plaza Grande pigeons scatter on startle + condors + seagulls)
  const birds = new OpenWorldBirds(scene);
  assert.ok(birds.getTotalBirdCount() >= 15, 'Should spawn pigeons, condors, and seagulls');
  birds.startlePigeons(0, 6);
  birds.update(0.05, 1.0, 0, 14, 6, 8, true);
  assert.ok(birds.getAirbornePigeonCount() > 0, 'Pigeons should burst into flight when startled');
  birds.dispose();

  // 5) Ground FX (footprints on sand, ripples on water, dynamic speed FOV), night windows & HD kart
  const groundFx = new OpenWorldGroundFx(scene);
  for (let i = 0; i < 10; i++) {
    groundFx.update(0.15, { x: i * 0.9, y: 1, z: 0, heading: 0, speed: 5, grounded: true, inVehicle: false, surface: 'sand', waterY: null, raining: false });
  }
  assert.ok(groundFx.getActiveFootprintCount() > 0, 'Walking on sand should leave footprints');
  for (let i = 0; i < 6; i++) {
    groundFx.update(0.15, { x: i * 0.4, y: 0.2, z: 0, heading: 0, speed: 3, grounded: true, inVehicle: false, surface: 'water', waterY: 0.3, raining: true });
  }
  assert.ok(groundFx.getActiveRippleCount() > 0, 'Wading in water should spawn ripples');
  groundFx.dispose();

  const fastFov = computeDynamicFov(54, 54, 32, true, 0.5);
  assert.ok(fastFov > 56, 'High speed + turbo should smoothly widen camera FOV');
  setSettlementNightFactor(0.95);
  const hdKart = buildEcuadorVehicleMesh('kart');
  assert.ok(hdKart.root instanceof THREE.Group);
});

test('Structure safety prevents El Panecillo hollow-hill drops & traps and rescues cleanly', () => {
  // Synthetic hill landmark with a 0.25m crack at (0, 0) rising to y=30
  const hillWalk: LandmarkWalk = {
    venue: 'panecillo_quito',
    minX: -12,
    maxX: 12,
    minZ: -12,
    maxZ: 12,
    covers: (x, z) => Math.hypot(x, z) <= 12,
    topAt: (x, z) => (Math.hypot(x, z) <= 12 ? 30 : -Infinity),
    ceilingAbove: () => Infinity,
    standAt: (x, z, fromY, reach) => {
      if (Math.hypot(x, z) <= 0.15) return null; // micro seam crack!
      if (Math.hypot(x, z) <= 12 && fromY + reach >= 29.5) return 30;
      return null;
    },
    solidBetween: () => false,
    waterAt: () => null,
  };
  const standFn = (x: number, z: number, fromY: number, reach: number) =>
    sampleWalkableWithSeamTolerance(hillWalk, x, z, fromY, reach);

  // Seam tolerance catches adjacent rock surface instead of dropping into hollow hill
  assert.equal(standFn(0, 0, 30, 0.8), 30);

  // safeLandmarkGroundY lands on top (y=30), never falling through to raw terrain (y=0)
  const landed = safeLandmarkGroundY(hillWalk, 0, 0, 30, 0, () => null);
  assert.equal(landed, 30);

  // Player stuck deep inside hollow shell (y=5 under top=30 with open sky above) is detected as trapped
  assert.equal(isTrappedInStructure(hillWalk, 0, 5, 0, 0, () => null), true);
  assert.equal(isTrappedInStructure(hillWalk, 0, 30, 0, 0, standFn), false);
  assert.equal(isTrappedInStructure(null, 0, -3, 0, 0, () => 0), true);

  // SafePositionTracker only records solidly grounded spots with >= 2 walkable neighbors
  const tracker = new SafePositionTracker();
  tracker.reset(10, 0, 10);
  assert.equal(tracker.recordIfSafe(2, 30, 2, standFn), true);
  assert.deepEqual(tracker.get(), { x: 2, y: 30, z: 2 });
  assert.equal(tracker.recordIfSafe(2, 5, 2, () => null), false);
  assert.deepEqual(tracker.get(), { x: 2, y: 30, z: 2 });

  // Jumping off the side of a raised structure (open air outside roof edge, inside walk.covers)
  const deckWalk: LandmarkWalk = {
    venue: 'carondelet',
    minX: -15,
    maxX: 15,
    minZ: -15,
    maxZ: 15,
    covers: (x, z) => Math.abs(x) <= 15 && Math.abs(z) <= 15,
    topAt: (x, z) => (Math.abs(x) <= 5 && Math.abs(z) <= 5 ? 10 : -Infinity),
    ceilingAbove: () => Infinity,
    standAt: (x, z, fromY, reach) => {
      if (Math.abs(x) <= 5 && Math.abs(z) <= 5 && fromY + reach >= 9.5) return 10;
      return null;
    },
    solidBetween: () => false,
    waterAt: () => null,
  };
  const deckStand = (x: number, z: number, fromY: number, reach: number) =>
    sampleWalkableWithSeamTolerance(deckWalk, x, z, fromY, reach);

  // Just past the side edge (x=5.2, open air beside the 10m deck): never snag or bounce back up
  assert.equal(deckStand(5.2, 0, 10, 0.8), null);
  assert.equal(safeLandmarkGroundY(deckWalk, 5.2, 0, 10, 0, deckStand), 0);
  assert.equal(isTrappedInStructure(deckWalk, 5.2, 5, 0, 0, deckStand), false);
  // Falling under a roof overhang (inside footprint x=4.8, top=10, fromY=6) lands on ground, not roof
  assert.equal(safeLandmarkGroundY(deckWalk, 4.8, 0, 6, 0, () => null), 0);
});

test('Asset cache marks shared GPU resources and disposes only owned objects', () => {
  const sharedGeo = new THREE.BoxGeometry(1, 1, 1);
  const sharedMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const ownedGeo = new THREE.BoxGeometry(1, 1, 1);
  const ownedMat = new THREE.MeshBasicMaterial({ color: 0xff0000 });

  let sharedDisposed = 0;
  let ownedDisposed = 0;
  sharedGeo.addEventListener('dispose', () => { sharedDisposed++; });
  sharedMat.addEventListener('dispose', () => { sharedDisposed++; });
  ownedGeo.addEventListener('dispose', () => { ownedDisposed++; });
  ownedMat.addEventListener('dispose', () => { ownedDisposed++; });

  const sharedRoot = new THREE.Group();
  sharedRoot.add(new THREE.Mesh(sharedGeo, sharedMat));
  markSharedAssets(sharedRoot);

  const mixedGroup = new THREE.Group();
  mixedGroup.add(new THREE.Mesh(sharedGeo, sharedMat));
  mixedGroup.add(new THREE.Mesh(ownedGeo, ownedMat));
  mixedGroup.add(new THREE.Mesh(ownedGeo, ownedMat)); // duplicate ref should only dispose once

  disposeOwnedObject(mixedGroup);
  assert.equal(sharedDisposed, 0, 'Shared cached assets must never be disposed');
  assert.equal(ownedDisposed, 2, 'Owned geometry and material should each dispose exactly once');
});

test('batchStaticMeshes merges static meshes per material while leaving markDynamic children intact', () => {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const a = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
  const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
  const c = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
  b.position.x = 2;
  c.position.x = 4;
  const moving = markDynamic(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat));
  moving.name = 'SlidingDoor';
  moving.position.z = 1;
  root.add(a, b, c, moving);

  const removed = batchStaticMeshes(root);
  assert.equal(removed, 2, 'Should merge 3 static meshes into 1 batched mesh');
  assert.equal(root.getObjectByName('SlidingDoor'), moving, 'Dynamic mesh must remain untouched');
  disposeOwnedObject(root);
});

test('Metro San Francisco escalator tunnel & handrails stay properly pitched and below street level', () => {
  const sfIdx = METRO_STATIONS.findIndex((s) => s.id === 'san_francisco');
  const sf = METRO_STATIONS[sfIdx];
  const rig = buildMetroStationRig(sf, sfIdx, 0, getMetroStationYaw(sfIdx));
  rig.group.updateMatrixWorld(true);

  const rampFloor = rig.group.getObjectByName('MetroRampFloor') as THREE.Mesh;
  assert.ok(rampFloor, 'MetroRampFloor should exist');
  assert.ok(rampFloor.rotation.x < 0, 'rampFloor must slope downward toward -Z (negative rotation.x)');

  const invRoot = new THREE.Matrix4().copy(rig.group.matrixWorld).invert();
  const checkMaxLocalY = (name: string, maxAllowedY: number) => {
    let found = 0;
    rig.group.traverse((o) => {
      if (o.name !== name || !(o as THREE.Mesh).isMesh) return;
      found++;
      const mesh = o as THREE.Mesh;
      mesh.geometry.computeBoundingBox();
      const bb = mesh.geometry.boundingBox!;
      const matToRig = new THREE.Matrix4().multiplyMatrices(invRoot, mesh.matrixWorld);
      let maxY = -Infinity;
      for (const x of [bb.min.x, bb.max.x]) {
        for (const y of [bb.min.y, bb.max.y]) {
          for (const z of [bb.min.z, bb.max.z]) {
            const p = new THREE.Vector3(x, y, z).applyMatrix4(matToRig);
            if (p.y > maxY) maxY = p.y;
          }
        }
      }
      assert.ok(maxY <= maxAllowedY, `${name} sticks up to y=${maxY.toFixed(2)} (max ${maxAllowedY})`);
    });
    assert.ok(found > 0, `Expected at least one ${name}`);
  };

  checkMaxLocalY('MetroRampCeiling', -0.2);
  checkMaxLocalY('MetroTunnelSideWall', -0.2);
  checkMaxLocalY('MetroTunnelSideUpper', -0.2);
  checkMaxLocalY('MetroTunnelSideTrim', -0.2);
  checkMaxLocalY('MetroStairRetainWall', 0.05);
  checkMaxLocalY('MetroHandrail', 1.5);
  checkMaxLocalY('MetroBalustrade', 1.5);

  disposeOwnedObject(rig.group);
});

test('markSharedAssets protects material textures and disposeOwnedObject spares shared textures even on owned materials', () => {
  const mapTex = new THREE.Texture();
  const bumpTex = new THREE.Texture();
  const normalTex = new THREE.Texture();
  const ownedTex = new THREE.Texture();
  let sharedTexDisposed = 0;
  let ownedTexDisposed = 0;
  mapTex.addEventListener('dispose', () => { sharedTexDisposed++; });
  bumpTex.addEventListener('dispose', () => { sharedTexDisposed++; });
  normalTex.addEventListener('dispose', () => { sharedTexDisposed++; });
  ownedTex.addEventListener('dispose', () => { ownedTexDisposed++; });

  const sharedMat = new THREE.MeshStandardMaterial({ map: mapTex, bumpMap: bumpTex, normalMap: normalTex });
  const sharedRoot = new THREE.Group();
  sharedRoot.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), sharedMat));
  markSharedAssets(sharedRoot);
  assert.equal(mapTex.userData.sharedAsset, true);
  assert.equal(bumpTex.userData.sharedAsset, true);
  assert.equal(normalTex.userData.sharedAsset, true);

  // Non-shared material referencing a shared texture (mirrors plazaWorld/colonialPlaza reuse)
  const wrapperMat = new THREE.MeshStandardMaterial({ map: mapTex, bumpMap: bumpTex });
  const ownedMat = new THREE.MeshStandardMaterial({ map: ownedTex });
  const cleanupRoot = new THREE.Group();
  cleanupRoot.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), wrapperMat));
  cleanupRoot.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), ownedMat));

  disposeOwnedObject(cleanupRoot);
  assert.equal(sharedTexDisposed, 0, 'Shared textures must never be disposed via non-shared materials');
  assert.equal(ownedTexDisposed, 1, 'Owned texture should be disposed');
});

test('finalizeInstancedMeshes updates buffers, computes boundingSphere, and disables frustum culling', () => {
  const group = new THREE.Group();
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 3);
  im.setMatrixAt(0, new THREE.Matrix4().makeTranslation(0, 0, 0));
  im.setMatrixAt(1, new THREE.Matrix4().makeTranslation(10, 0, 0));
  im.setMatrixAt(2, new THREE.Matrix4().makeTranslation(-10, 0, 0));
  im.setColorAt(0, new THREE.Color(0xffd100));
  const clone = group.add(im).clone(true);
  const clonedIm = clone.children[0] as THREE.InstancedMesh;
  assert.equal(clonedIm.boundingSphere, null);
  assert.equal(clonedIm.frustumCulled, true);

  const prevMatVer = clonedIm.instanceMatrix.version;
  const prevColVer = clonedIm.instanceColor!.version;
  finalizeInstancedMeshes(clone);
  assert.ok(clonedIm.boundingSphere !== null, 'boundingSphere should be computed');
  assert.equal(clonedIm.frustumCulled, false);
  assert.ok(clonedIm.instanceMatrix.version > prevMatVer, 'instanceMatrix.needsUpdate should be flagged');
  assert.ok(clonedIm.instanceColor!.version > prevColVer, 'instanceColor.needsUpdate should be flagged');
});

test('runtime materials never assign bumpMap (prevents WebGL shader invisibility on Windows GPUs)', () => {
  const files = [
    'src/game/engine/characters.ts',
    'src/game/engine/plazaWorld.ts',
    'src/game/engine/colonialPlaza.ts',
    'src/game/engine/glbLandmarks.ts',
    'src/game/engine/openWorldRoads.ts',
    'src/game/engine/openWorldTerrain.ts',
    'src/game/engine/venues/venueBuildersCoastAmazon.ts',
    'src/game/engine/venues/venueBuildersSierra.ts',
    'src/game/engine/venues/venueBuildersSports.ts',
    'src/game/engine/pbrProceduralTextures.ts',
    'src/game/engine/natureGeometry.ts',
    'src/game/engine/openWorldSettlements.ts',
    'src/game/engine/openWorldUrbanDetails.ts',
    'src/game/engine/weatherPuddles.ts',
    'src/game/engine/gpuWeatherParticles.ts',
    'src/game/engine/motionBlurOverlay.ts',
  ];
  for (const rel of files) {
    const src = readFileSync(join(process.cwd(), rel), 'utf8');
    assert.ok(!/\bbumpMap\s*:(?!\s*THREE\.CanvasTexture)/.test(src), `${rel} must not assign bumpMap to materials`);
  }
});

test('normalizeGlbToGround centers baked Spline transforms on XZ and seats min.y flush at 0', () => {
  const rawNode = new THREE.Group();
  rawNode.position.set(927, 132.5, 440);
  rawNode.scale.setScalar(10);
  rawNode.add(new THREE.Mesh(new THREE.BoxGeometry(69, 26.5, 13.1), new THREE.MeshBasicMaterial()));
  const wrapper = normalizeGlbToGround(rawNode, 14.5);
  wrapper.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(wrapper);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  assert.ok(Math.abs(box.min.y) < 0.01, `min.y should be flush at 0 (got ${box.min.y})`);
  assert.ok(Math.abs(center.x) < 0.01, `center.x should be 0 (got ${center.x})`);
  assert.ok(Math.abs(center.z) < 0.01, `center.z should be 0 (got ${center.z})`);
  assert.ok(Math.abs(Math.max(size.x, size.z) - 14.5) < 0.05, `target length should match 14.5 (got ${Math.max(size.x, size.z)})`);
});

test('Metro stations are all North-South aligned, covered by subterranean cutout, have dark tunnel ends clear of escalators, and follow monotonic underground Hermite splines', () => {
  for (let i = 0; i < METRO_STATIONS.length; i++) {
    const st = METRO_STATIONS[i];
    assert.equal(st.yaw, Math.PI, `${st.id} must be aligned North-South (yaw=Math.PI)`);
    // Full subterranean chamber + far ends must trigger terrain depression
    assert.equal(isNearMetroSubterranean(st.x, st.z + 59), true, `${st.id} chamber center must depress far terrain`);
    assert.equal(isNearMetroSubterranean(st.x, st.z + 91), true, `${st.id} south end must depress far terrain`);
    assert.equal(isNearMetroSubterranean(st.x, st.z + 27), true, `${st.id} north end must depress far terrain`);

    // Check dark tunnel end collars and terminal end-caps
    const rig = buildMetroStationRig(st, i, 0, st.yaw);
    rig.group.updateMatrixWorld(true);
    const invStation = new THREE.Matrix4().copy(rig.group.matrixWorld).invert();
    let endCollars = 0;
    let endCaps = 0;
    rig.group.traverse((o) => {
      if (o.name === 'MetroDarkTunnelEnd') {
        endCollars++;
        o.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.geometry.computeBoundingBox();
          const bb = mesh.geometry.boundingBox!;
          const toStation = new THREE.Matrix4().multiplyMatrices(invStation, mesh.matrixWorld);
          for (const x of [bb.min.x, bb.max.x]) {
            for (const y of [bb.min.y, bb.max.y]) {
              for (const z of [bb.min.z, bb.max.z]) {
                const p = new THREE.Vector3(x, y, z).applyMatrix4(toStation);
                assert.ok(p.x <= -4.35, `${st.id} dark tunnel mesh encroaches on escalator corridor at lx=${p.x.toFixed(2)}`);
              }
            }
          }
        });
      }
      if (o.name === 'MetroDarkTunnelCap') endCaps++;
    });
    assert.equal(endCollars, 2, `${st.id} must have dark tunnel collars on both ends`);
    const isTerminal = i === 0 || i === METRO_STATIONS.length - 1;
    assert.equal(endCaps, isTerminal ? 1 : 0, `${st.id} terminal end-cap mismatch`);
    disposeOwnedObject(rig.group);
  }

  for (let i = 0; i < METRO_STATIONS.length - 1; i++) {
    const stA = METRO_STATIONS[i];
    const stB = METRO_STATIONS[i + 1];
    const a = { x: stA.x + 5.85, y: terrainHeight(stA.x, stA.z) + METRO_TUNNEL_DEPTH, z: stA.z + 59 };
    const b = { x: stB.x + 5.85, y: terrainHeight(stB.x, stB.z) + METRO_TUNNEL_DEPTH, z: stB.z + 59 };
    const sStart = sampleMetroRoute(a, b, 0.02);
    const sEnd = sampleMetroRoute(a, b, 0.98);
    assert.ok(Math.abs(Math.sin(sStart.yaw)) < 0.01, `seg ${i} departure yaw must match North-South rails`);
    assert.ok(Math.abs(Math.sin(sEnd.yaw)) < 0.01, `seg ${i} arrival yaw must match North-South rails`);
    let prevZ = a.z;
    for (let step = 1; step <= 20; step++) {
      const s = sampleMetroRoute(a, b, step / 20);
      assert.ok(Number.isFinite(s.x) && Number.isFinite(s.y) && Number.isFinite(s.z) && Number.isFinite(s.yaw));
      assert.ok(s.z <= prevZ + 0.01, `seg ${i} route must move strictly Northbound (no looping back)`);
      prevZ = s.z;
    }

    // Verify the actual double-track Hermite tunnel never intersects ANY station's escalator or chamber and stays >= 3m underground
    const p0 = { x: stA.x + 7.8, y: terrainHeight(stA.x, stA.z) + METRO_TUNNEL_DEPTH, z: stA.z + 59 - METRO_NORTH_STRAIGHT };
    const p1 = { x: stB.x + 7.8, y: terrainHeight(stB.x, stB.z) + METRO_TUNNEL_DEPTH, z: stB.z + 59 + METRO_SOUTH_STRAIGHT };
    const halfW = 3.4;
    for (let k = 0; k <= 40; k++) {
      const pt = sampleMetroHermite(p0, p1, k / 40);
      const gy = terrainHeight(pt.x, pt.z);
      assert.ok(gy - (pt.y + 5.4) >= 3.0, `seg ${i} tunnel roof protrudes near surface at (${pt.x.toFixed(1)}, ${pt.z.toFixed(1)})`);
      for (const st of METRO_STATIONS) {
        const inEscX = pt.x + halfW > st.x - 4.25 && pt.x - halfW < st.x + 4.25;
        const inEscZ = pt.z > st.z && pt.z < st.z + 27.5;
        assert.ok(!(inEscX && inEscZ), `seg ${i} tunnel overlaps ${st.id} escalator at (${pt.x.toFixed(1)}, ${pt.z.toFixed(1)})`);
        const inChZ = pt.z > st.z + 27.5 && pt.z < st.z + 90.5;
        assert.ok(!inChZ, `seg ${i} tunnel overlaps ${st.id} chamber at z=${pt.z.toFixed(1)}`);
      }
    }
  }
});

test('openWorld.standAt blocks vertical walls via solidBetween even inside plaza bounds', () => {
  const src = readFileSync(join(process.cwd(), 'src/game/engine/openWorld.ts'), 'utf8');
  assert.ok(src.includes('walk.solidBetween(x, z, fromY + 0.3, fromY + 1.55)'), 'standAt must check solidBetween for grounded wall collisions');
  assert.ok(src.includes('walk.solidBetween(x, z, g + 0.35, g + 1.55)'), 'standAt must check headroom above walkable hits');
  assert.ok(src.includes('fromY < baseY + 4.2'), 'mounted.blocked height cap must prevent jumping through walls');
});

test('shared textures and cloned photoTextures survive disposeOwnedObject even on non-shared materials', () => {
  const original = new THREE.Texture();
  const clone = original.clone();
  let disposed = 0;
  original.addEventListener('dispose', () => { disposed++; });
  clone.addEventListener('dispose', () => { disposed++; });

  markSharedTexture(original);
  // Clone shares the same backing Source — must also be protected even without calling markSharedTexture on clone
  const heroMat = new THREE.MeshPhysicalMaterial({ map: original, normalMap: clone });
  const root = new THREE.Group();
  root.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), heroMat));
  disposeOwnedObject(root);
  assert.equal(disposed, 0, 'Original and cloned shared textures must never be disposed');

  const photoSrc = readFileSync(join(process.cwd(), 'src/game/engine/photoTextures.ts'), 'utf8');
  assert.ok(photoSrc.includes('return markSharedTexture(tex);'), 'photoTextures.load must register shared textures');
  assert.ok(photoSrc.includes('markSharedTexture(cloneOf(pair.map))'), 'photoTextures.withRepeat must register cloned map');
  assert.ok(photoSrc.includes('markSharedTexture(cloneOf(pair.normalMap))'), 'photoTextures.withRepeat must register cloned normalMap');
});

test('refreshSharedTexturesForNewRenderer bumps texture version for re-upload on new renderers', () => {
  const tex = new THREE.Texture();
  tex.image = {};
  markSharedTexture(tex);
  const prevVersion = tex.version;
  refreshSharedTexturesForNewRenderer();
  assert.ok(tex.version > prevVersion, 'Shared texture version must increment on renderer refresh');
});

test('CarondeletEngine and OpenWorld enforce deterministic compile, context restore, and chapter visibility', () => {
  const engineSrc = readFileSync(join(process.cwd(), 'src/game/engine/CarondeletEngine.ts'), 'utf8');
  const openWorldSrc = readFileSync(join(process.cwd(), 'src/game/engine/openWorld.ts'), 'utf8');
  assert.ok(engineSrc.includes('refreshSharedTexturesForNewRenderer()'), 'Engine must refresh shared textures on init/restore');
  assert.ok(engineSrc.includes('webglcontextrestored'), 'Engine must recover from WebGL context loss');
  assert.ok(engineSrc.includes('this.world.setOpenWorld(null);'), 'Engine must restore plaza visibility when leaving Open World');
  assert.ok(!engineSrc.includes('this.renderer.compileAsync('), 'Engine must use synchronous compile instead of flaky compileAsync');
  assert.ok(!openWorldSrc.includes('this.deps.renderer.compileAsync('), 'OpenWorld mount must use synchronous compile');
});

test('settlement material, hero GLB UVs, SkinnedMesh shadow safety, HD traffic, and volumetric clouds hold', () => {
  const settle = readFileSync(join(process.cwd(), 'src/game/engine/openWorldSettlements.ts'), 'utf8');
  assert.ok(settle.includes('geo.computeVertexNormals()'), 'Settlement mesher must compute normals');
  assert.ok(settle.includes("geo.setAttribute('uv1'"), 'Settlement mesher must generate UV1 for plaster PBR');
  assert.ok(settle.includes('plasterNormalUv1.channel = 1'), 'Settlement PBR normalMap must bind to UV channel 1');

  const charSrc = readFileSync(join(process.cwd(), 'src/game/engine/glbCharacter.ts'), 'utf8');
  assert.ok(!charSrc.includes('new THREE.MeshPhysicalMaterial'), 'Character cloth must not use MeshPhysicalMaterial');
  const rigSrc = readFileSync(join(process.cwd(), 'src/game/engine/characters.ts'), 'utf8');
  assert.ok(rigSrc.includes('createSlotMaterial(slot, false)') && !rigSrc.includes('createSlotMaterial(slot, isHero)'), 'Skinned hero must use MeshStandardMaterial');
  assert.ok(rigSrc.includes('mesh.castShadow = false;'), 'SkinnedMesh must not castShadow to avoid Windows ANGLE 1282');

  const trafficSrc = readFileSync(join(process.cwd(), 'src/game/engine/openWorldTraffic.ts'), 'utf8');
  assert.ok(trafficSrc.includes('useHd = true'), 'All NPC and police vehicles must default to HD GLB models');
  const atmSrc = readFileSync(join(process.cwd(), 'src/game/engine/openWorldAtmosphere.ts'), 'utf8');
  assert.ok(!atmSrc.includes('createCloudTexture'), 'Legacy flat sprite clouds must be removed from OpenWorldAtmosphere');
  const volcSrc = readFileSync(join(process.cwd(), 'src/game/engine/openWorldVolcanoes.ts'), 'utf8');
  assert.ok(volcSrc.includes('getRockPbrTextures()') && volcSrc.includes('computeVertexNormals()'), 'Volcanoes must use PBR MeshStandardMaterial with normals');
  const lmSrc = readFileSync(join(process.cwd(), 'src/game/engine/glbLandmarks.ts'), 'utf8');
  assert.ok(lmSrc.includes('getRockPbrTextures()') && lmSrc.includes('getFoliagePbrTextures()') && lmSrc.includes('getConcretePlasterPbrTextures()'), '3D landmarks (Basílica, Arbolito, Carondelet, etc.) must use procedural PBR maps');
  const engSrc = readFileSync(join(process.cwd(), 'src/game/engine/CarondeletEngine.ts'), 'utf8');
  assert.ok(engSrc.includes('this.rebuildPlayerRig(this.selectedSkinId);') && engSrc.includes('playerParts'), 'openFreeWorld must rebuild playerRig cleanly and expose playerParts diagnostics');

  const g = new THREE.BoxGeometry(1, 1, 1);
  g.deleteAttribute('uv');
  const root = new THREE.Group();
  root.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial()));
  ensureTriplanarUvs(root);
  const uv = g.getAttribute('uv');
  assert.ok(uv && uv.count === g.getAttribute('position').count, 'ensureTriplanarUvs must create uv');
  for (let i = 0; i < uv.count; i++) assert.ok(Number.isFinite(uv.getX(i)) && Number.isFinite(uv.getY(i)));

  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial(), 2);
  const kit = new THREE.Group();
  kit.add(inst);
  markSharedAssets(kit);
  let disposed = false;
  inst.addEventListener('dispose', () => { disposed = true; });
  disposeOwnedObject(kit);
  assert.equal(disposed, false, 'Shared InstancedMesh must survive disposeOwnedObject');
});

test('ultra-realism suite: indoor rain shelter, volumetric sky, GPU particles, dynamic puddles, motion blur, and procedural UVs', () => {
  // 1. OpenWorldAtmosphere suppresses rain particles whenever sheltered (even outdoors flag = false)
  const scene = new THREE.Scene();
  const atm = new OpenWorldAtmosphere(scene);
  const rainDay = evaluateDayNight(14, 'sierra', 1);
  rainDay.raining = true;
  const camPos = new THREE.Vector3(0, 14, 0);
  atm.update(0.25, rainDay, 'sierra', camPos, null, false, false);
  assert.equal(atm.getRainVisible(), true, 'Rain must be visible outdoors when raining');
  atm.update(0.25, rainDay, 'sierra', camPos, null, false, true);
  assert.equal(atm.getRainVisible(), false, 'Rain must be suppressed immediately when sheltered inside a roofed structure');
  atm.dispose();

  // 2. CarondeletEngine defines isPlayerSheltered() covering ceilingAbove, Casa Museo, and Metro station
  const engineSrc = readFileSync(join(process.cwd(), 'src/game/engine/CarondeletEngine.ts'), 'utf8');
  assert.ok(engineSrc.includes('private isPlayerSheltered(): boolean'), 'Engine must centralize shelter detection');
  assert.ok(engineSrc.includes('walk.ceilingAbove(this.px, this.pz, this.py) < Infinity'), 'Shelter must check landmark ceilings');
  assert.ok(engineSrc.includes('isInsideCasaMuseo(this.px, this.pz)'), 'Shelter must check Casa Museo interior');
  assert.ok(engineSrc.includes('this.inMetroStationId !== null'), 'Shelter must check Metro station interiors');

  // 3. OpenWorldSky uses volumetric FBM GLSL clouds and no flat SphereGeometry cloud meshes
  const sky = new OpenWorldSky();
  assert.ok(sky.uniforms.uCloudCover, 'Sky must expose uCloudCover uniform');
  assert.ok(sky.uniforms.uWetness, 'Sky must expose uWetness uniform');
  assert.ok(sky.uniforms.uLightning, 'Sky must expose uLightning uniform');
  let instancedClouds = 0;
  sky.group.traverse((o) => {
    if ((o as THREE.InstancedMesh).isInstancedMesh) instancedClouds++;
  });
  assert.equal(instancedClouds, 0, 'Sky must not use legacy flat sphere InstancedMesh clouds');
  sky.update(0, 0, 12, 0, new THREE.Color(0x9bc4e8), true, 0.05, 0.8, 0.6, 'amazonia');
  assert.ok((sky.uniforms.uCloudCover.value as number) > 0.7, 'Stormy Amazon sky should raise volumetric cloud cover');
  sky.dispose();

  // 4. GpuWeatherParticles runs 100% shader-driven rain & motes with clean shelter cutoff
  const gpuFx = new GpuWeatherParticles();
  gpuFx.update(0.1, 1.5, camPos, true, false, 0.8, 'amazonia', 1.4);
  assert.ok(gpuFx.getRainIntensity() > 0.2, 'GPU rain should ramp up outdoors');
  gpuFx.update(0.1, 1.6, camPos, true, true, 0.8, 'amazonia', 1.4);
  assert.equal(gpuFx.getRainIntensity(), 0, 'GPU rain must cut to zero when sheltered');
  gpuFx.dispose();

  // 5. WeatherPuddles expand with wetness and detect hydroplane queries accurately
  const puddles = new WeatherPuddles();
  const spot = puddles.getFirstSpot();
  assert.ok(puddles.getPuddleCount() >= 20 && spot !== null, 'WeatherPuddles must place organic puddles across Ecuador');
  puddles.update(0.016, 1.0, 0, rainDay, camPos);
  assert.equal(puddles.isInPuddle(spot.x, spot.z), false, 'Puddles must not be active when wetness=0');
  puddles.update(0.016, 1.5, 1.0, rainDay, camPos);
  assert.equal(puddles.isInPuddle(spot.x, spot.z), true, 'Puddles must report active hit at center when wetness=1');
  puddles.dispose();

  // 6. MotionBlurOverlay hides at rest / reducedComfort and activates at high velocity
  const blur = new MotionBlurOverlay();
  blur.update(0.1, 0, 0, false, true, false);
  assert.equal(blur.mesh.visible, false, 'Motion blur must hide when stationary');
  blur.update(0.1, 26, 0.2, true, true, false);
  assert.equal(blur.mesh.visible, true, 'Motion blur must activate at high speed');
  assert.ok(blur.getIntensity() > 0.15, 'Motion blur intensity should scale with velocity');
  blur.update(0.1, 26, 0.2, true, true, true);
  assert.equal(blur.mesh.visible, false, 'Motion blur must respect reducedComfort');
  blur.dispose();

  // 7. Nature procedural Mesher.build() outputs valid tri-planar uv attribute for PBR maps
  const m = new Mesher();
  m.blob(new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 1, 1), 1, new THREE.Color(0x4c7c38));
  const geo = m.build();
  const uv = geo.getAttribute('uv');
  assert.ok(uv && uv.count === geo.getAttribute('position').count, 'Mesher.build() must generate matching uv attribute');
  geo.dispose();
});
