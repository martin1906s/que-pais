import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import * as THREE from 'three';
import { ambientDrivingAudio } from './ambientDrivingAudio';
import { clipRecorder } from './clipRecorder';
import { EMOTE_WHEEL_OPTIONS } from '../components/EmoteWheelModal';
import { GLIDER_RAMPS, OpenWorldAttractions } from './engine/openWorldAttractions';
import { MEGA_RAMPS, OpenWorldChaos, SECRET_CODES } from './engine/openWorldChaos';
import { evaluateDayNight } from './engine/openWorldDayNight';
import { OpenWorldGps } from './engine/openWorldGps';
import { OpenWorldSky } from './engine/openWorldSky';
import { OpenWorldStallsAndLights, STREET_STALLS } from './engine/openWorldStalls';
import { roadDistance } from './engine/openWorldTerrain';
import { applyVehicleTuning, buildEcuadorVehicleMesh, getVehicleDisplayName, OpenWorldTraffic, TRAFFIC_INTERSECTIONS } from './engine/openWorldTraffic';
import { METRO_STATIONS, METRO_TUNNEL_DEPTH, OpenWorldTransit, TROLE_STOPS } from './engine/openWorldTransit';
import { OpenWorldExtras, STREET_RACES, TECNICAR_GARAGE_POS } from './engine/openWorldExtras';
import { CODERS_MONUMENT_POS, HISTORICAL_PLAQUES, OpenWorldLoreAndCoders } from './engine/openWorldLore';
import { OpenWorldSoapbox, SOAPBOX_CHECKPOINTS, SOAPBOX_START } from './engine/openWorldSoapbox';
import { computeCrashImpact, computeSlopeGrade, stepVehicleKinematics } from './engine/vehiclePhysics';
import { OpenWorldAtmosphere } from './engine/openWorldAtmosphere';
import { OpenWorldBirds } from './engine/openWorldBirds';
import { OpenWorldDestructibles } from './engine/openWorldDestructibles';
import { computeDynamicFov, OpenWorldGroundFx } from './engine/openWorldGroundFx';
import { setSettlementNightFactor } from './engine/openWorldSettlements';
import { OpenWorldOcean } from './engine/openWorldWaterShader';
import { OpenWorldUrbanDetails } from './engine/openWorldUrbanDetails';
import { CockpitInterior } from './engine/cockpitInterior';
import { createInitialSuspensionState, stepChassisSuspension, VehicleVisualFx } from './engine/vehicleVisualFx';
import { setRoadWetness } from './engine/openWorldRoads';
import { OpenWorldWanted } from './engine/openWorldWanted';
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
  assert.ok(appSrc.includes('onStartEndless={handleStartFreeRoam}'));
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

test('Ecuadorian attractions (Chiva, Train, Equator, Swing, Gliders, Monigotes, Market) and 8-emote wheel work cleanly', () => {
  assert.equal(EMOTE_WHEEL_OPTIONS.length, 8);
  assert.equal(GLIDER_RAMPS.length, 3);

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
  assert.equal(MEGA_RAMPS.length, 0);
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
  assert.equal(MEGA_RAMPS.length, 0);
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
  // Every Metro station, Trolebús stop, and TecniCar garage MUST sit on the sidewalk, NEVER in the road!
  for (const st of METRO_STATIONS) {
    assert.ok(roadDistance(st.x, st.z) >= 8.0, `Metro station ${st.name} sits too close to road`);
  }
  for (const stop of TROLE_STOPS) {
    assert.ok(roadDistance(stop.x, stop.z) >= 8.0, `Trole stop ${stop.name} sits too close to road`);
  }
  assert.ok(roadDistance(TECNICAR_GARAGE_POS.x, TECNICAR_GARAGE_POS.z) >= 10.0, 'TecniCar garage sits in road');
  const transit = new OpenWorldTransit(() => 0);
  assert.equal(transit.findPrompt(-34, 18)?.kind, 'metro_enter');
  const plat = transit.enterMetroStation('san_francisco');
  assert.ok(plat !== null, 'enterMetroStation should return underground platform spawn');
  assert.ok(plat!.y < -8.0, 'underground platform should sit at subterranean depth');
  assert.ok(transit.metroPlatformStandAt('san_francisco', plat!.x, plat!.z) !== null);
  assert.equal(transit.findPrompt(plat!.x, plat!.z, 'san_francisco')?.kind, 'metro');
  const next = transit.boardMetroAt('san_francisco');
  assert.equal(next.id, 'la_carolina');
  assert.equal(transit.metroY, METRO_TUNNEL_DEPTH);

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
