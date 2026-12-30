import * as THREE from 'three';
import { getSafeOutdoorAnchor } from '../rules';
import type { CharacterLook, EraDefinition, EraObjectiveSpec } from '../types';
import { buildAnimatedCharacter, type AnimatedCharacterRig } from './characters';
import { ALLY_LOOKS, type ObjectiveActor, type RoleNpcActor, type RoleNpcKind } from './engineTypes';

export function buildObjectiveActorMesh(
  eraActorsGroup: THREE.Group,
  shadowTex: THREE.CanvasTexture,
  spec: EraObjectiveSpec,
  era: EraDefinition,
  idx: number,
): ObjectiveActor {
  const g = new THREE.Group();
  let citizenRig: AnimatedCharacterRig | undefined;

  const ringColor =
    era.missionMode === 'sabotaje_corrupcion'
      ? 0xd62828
      : era.missionMode === 'encender_protesta'
        ? 0xa855f7
        : era.missionMode === 'escolta_pueblo'
          ? 0x22c55e
          : 0xf4c430;

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.18, 22),
    new THREE.MeshBasicMaterial({
      color: ringColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);

  if (spec.shape === 'citizen') {
    const look = ALLY_LOOKS[idx % ALLY_LOOKS.length];
    citizenRig = buildAnimatedCharacter(look, 'ally', shadowTex, 0.98);
    g.add(citizenRig.root);
  } else {
    const mainMat = new THREE.MeshStandardMaterial({
      color: spec.color,
      roughness: 0.34,
      metalness: 0.3,
      emissive: spec.color,
      emissiveIntensity: 0.28,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf4c430,
      roughness: 0.25,
      metalness: 0.7,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 });

    const bodyGroup = new THREE.Group();
    bodyGroup.position.y = spec.shape === 'barrier' || spec.shape === 'candle' ? 0.65 : 1.08;
    g.add(bodyGroup);
    g.userData.bodyGroup = bodyGroup;

    if (spec.shape === 'scroll') {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.85, 10), mainMat);
      cyl.rotation.z = 0.4;
      bodyGroup.add(cyl);
    } else if (spec.shape === 'rail') {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.26, 0.32), mainMat);
      beam.rotation.z = 0.22;
      bodyGroup.add(beam);
    } else if (spec.shape === 'barrel') {
      bodyGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.9, 12), mainMat));
    } else if (spec.shape === 'camera') {
      bodyGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.46, 0.44), darkMat));
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.42, 10), mainMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.z = 0.32;
      bodyGroup.add(lens);
    } else if (spec.shape === 'mic') {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.9, 8), darkMat);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), mainMat);
      head.position.y = 0.48;
      bodyGroup.add(stand, head);
    } else if (spec.shape === 'candle') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.4, 8), darkMat);
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.85, 10), mainMat);
      candle.position.y = 0.55;
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), goldMat);
      flame.position.y = 1.15;
      bodyGroup.add(base, candle, flame);
    } else if (spec.shape === 'barrier') {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 0.72), mainMat);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.2, 0.76), goldMat);
      stripe.position.y = 0.2;
      bodyGroup.add(box, stripe);
    } else {
      bodyGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.32), mainMat));
      const top = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), goldMat);
      top.position.y = 0.45;
      bodyGroup.add(top);
    }
  }

  g.position.set(spec.x, 0, spec.z);
  eraActorsGroup.add(g);

  return {
    spec,
    group: g,
    collected: false,
    hp: era.missionMode === 'sabotaje_corrupcion' ? 2 : 1,
    beaconRing: ring,
    citizenRig,
  };
}

export function spawnRoleNpcActors(
  eraActorsGroup: THREE.Group,
  shadowTex: THREE.CanvasTexture,
  era: EraDefinition,
): RoleNpcActor[] {
  const configs: Array<{ kind: RoleNpcKind; label: string; color: number; x: number; z: number; look: CharacterLook }> = [
    {
      kind: 'vendedor',
      label: 'Encebollero (+1 Vida)',
      color: 0x10b981,
      x: -10.5,
      z: 1.5,
      look: { skinColor: 0xd9a17b, coatColor: 0xf8fafc, pantsColor: 0x1e293b, accentColor: 0x10b981, hatStyle: 'cap', hatColor: 0x10b981, propType: 'none' },
    },
    {
      kind: 'reportero',
      label: 'Reportero (+Pueblo)',
      color: 0x38bdf8,
      x: 10.2,
      z: 1.2,
      look: { skinColor: 0xe0b28e, coatColor: 0x334155, pantsColor: 0x0f172a, accentColor: 0x38bdf8, hatStyle: 'beanie', hatColor: 0x1e293b, propType: 'camera' },
    },
    {
      kind: 'musico',
      label: 'Músico (Turbo)',
      color: 0xfacc15,
      x: -9.5,
      z: 13.8,
      look: { skinColor: 0xc98b63, coatColor: 0x7c2d12, pantsColor: 0x1c1917, accentColor: 0xfacc15, hatStyle: 'andino', hatColor: 0x292524, outfitStyle: 'poncho', propType: 'guitar' },
    },
    {
      kind: 'ciudadano',
      label: era.isMemorial ? 'Vecino solidario' : 'Vecino (+$20)',
      color: 0xe2e8f0,
      x: 9.8,
      z: 14.0,
      look: { skinColor: 0xdfa984, coatColor: 0xfefce8, pantsColor: 0xbe123c, accentColor: 0xf4c430, hatStyle: 'panama', hatColor: 0xf7ecd2, outfitStyle: 'pollera', hairStyle: 'braids' },
    },
  ];

  const actors: RoleNpcActor[] = [];
  for (const cfg of configs) {
    const safe = getSafeOutdoorAnchor(era.venue, cfg.x, cfg.z, 1.2);
    const rig = buildAnimatedCharacter(cfg.look, 'ally', shadowTex, 0.94);
    rig.root.position.set(safe.x, 0, safe.z);
    eraActorsGroup.add(rig.root);
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.88, 18),
      new THREE.MeshBasicMaterial({ color: cfg.color, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(safe.x, 0.04, safe.z);
    eraActorsGroup.add(halo);
    actors.push({
      kind: cfg.kind,
      label: cfg.label,
      rig,
      halo,
      x: safe.x,
      z: safe.z,
      homeX: safe.x,
      homeZ: safe.z,
      facing: Math.random() * Math.PI * 2,
      walkPhase: Math.random() * 6,
      cooldown: 0,
    });
  }
  return actors;
}
