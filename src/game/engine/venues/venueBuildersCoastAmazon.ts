import * as THREE from 'three';
import type { VenueTheme } from '../../types';
import { createBooby, createMarineIguana, createTortoise } from '../fauna';
import { createRockMesh, plantTrees } from '../flora';
import type { VenueBuildContext } from './venueContext';

export function buildCoastAmazonVenue(v: VenueTheme, ctx: VenueBuildContext): boolean {
  const {
    aniso, decorOnly, venueGroup, plazaFloor, mats,
    carondeletStucco, earthTex, ambientAnimals,
    surroundings, sirenLights, flickeringFlames,
    addAmbient, addSignboard, addFlagPole, addInstancedLamps,
    addAndeanBackdrop, addWindowBay, addPoliceCar, addCentralMonolith, addFlamePile,
  } = ctx;
  void decorOnly; void surroundings; void sirenLights; void flickeringFlames;
  void addAmbient; void addPoliceCar; void addCentralMonolith; void addFlamePile;
  void addWindowBay; void addFlagPole; void addAndeanBackdrop;

    if (v === 'cruces_guayaquil_1922') {
      plazaFloor.material = mats.cobble;

      const customs = new THREE.Mesh(new THREE.BoxGeometry(36, 9.0, 6.2), mats.warmStucco);
      customs.position.set(0, 4.5, -11.4);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(37, 0.9, 7.2), mats.terracotta);
      roof.position.set(0, 9.3, -11.4);
      venueGroup.add(customs, roof);
      [-12, -6, 6, 12].forEach((wx) => addWindowBay(wx, 5.8, -8.25, true));
      addSignboard('GUAYAQUIL · 15 NOV 1922', 'LAS CRUCES SOBRE EL AGUA', 0, 7.8, -8.2, 12.6, 1.9, 0, aniso);
      addFlagPole(0, 9.8, -10.5, 4.6);

      [-11.0, 11.0].forEach((px) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 2.6), mats.wood);
        post.position.set(px, 1.3, 7.0);
        venueGroup.add(post);
      });

      const water = new THREE.Mesh(new THREE.PlaneGeometry(80, 32), mats.water);
      water.rotation.x = -Math.PI / 2;
      water.position.set(0, 0.04, 31.8);
      venueGroup.add(water);
      const _wm = water; ctx.setActiveWaterMesh(_wm);

      for (const side of [-15, 15]) {
        const seawall = new THREE.Mesh(new THREE.BoxGeometry(22, 0.95, 1.25), mats.stone);
        seawall.position.set(side, 0.48, 15.8);
        venueGroup.add(seawall);
      }

      [-10, -4, 0, 5, 11].forEach((cx, i) => {
        const crossG = new THREE.Group();
        crossG.position.set(cx, 0.25, 18.8 + (i % 2) * 1.6);
        const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 1.8), mats.wood);
        const hBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.24), mats.wood);
        hBar.position.z = -0.35;
        crossG.add(vBar, hBar);
        venueGroup.add(crossG);
      });

      plantTrees(venueGroup, [[-19, -2], [19, -2], [-19, 13], [19, 13]], ['royalPalm', 'coconut']);
      addInstancedLamps([[-12, 15], [0, 15], [12, 15]]);
    return true;
  }
    if (v === 'lago_agrio') {
      plazaFloor.material = mats.earthJungle;

      const camp = new THREE.Mesh(new THREE.BoxGeometry(28, 6.4, 6.2), mats.steel);
      camp.position.set(0, 3.2, -11.4);
      venueGroup.add(camp);
      addSignboard('AMAZONÍA · 1972', 'POZO LAGO AGRIO · OLEODUCTO SOTE', 0, 5.2, -8.2, 12.6, 1.9, 0, aniso);
      addFlagPole(0, 6.4, -10.5, 4.6);

      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 50, 14), mats.gold);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0, 1.25, -8.2);
      venueGroup.add(pipe);

      [-10.0, 10.0].forEach((dx) => {
        const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.0, 4.4), mats.stone);
        base.position.set(dx, 0.5, 10.0);
        const tower = new THREE.Mesh(new THREE.ConeGeometry(2.1, 13.8, 4), mats.iron);
        tower.position.set(dx, 7.8, 10.0);
        tower.rotation.y = Math.PI / 4;
        venueGroup.add(base, tower);
        addFlamePile(dx, 12.6);
      });

      plantTrees(
        venueGroup,
        [
          [-22, -4], [-22, 6], [-22, 16], [22, -4], [22, 6], [22, 16],
          [-12, 21], [12, 21], [-26, -14], [26, -14],
        ],
        ['kapok', 'amazonPalm'],
      );
      addInstancedLamps([[-14, -2], [14, -2]]);
    return true;
  }
    if (v === 'malecon_abdala') {
      plazaFloor.material = mats.cobble;

      const stage = new THREE.Mesh(new THREE.BoxGeometry(32, 2.2, 7.2), mats.stageDark);
      stage.position.set(0, 1.1, -11.4);
      const backdrop = new THREE.Mesh(new THREE.BoxGeometry(30, 8.2, 0.9), mats.orange);
      backdrop.position.set(0, 5.8, -14.2);
      venueGroup.add(stage, backdrop);
      addSignboard('MALECÓN · 1996', 'EL SHOW DE LA TARIMA', 0, 7.4, -13.6, 14.5, 2.0, 0, aniso);
      addFlagPole(13.5, 2.2, -10.5, 5.0);

      const barrier = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.3, 1.8), mats.gold);
      barrier.position.set(0, 0.65, 10.65);
      venueGroup.add(barrier);

      const water = new THREE.Mesh(new THREE.PlaneGeometry(80, 32), mats.water);
      water.rotation.x = -Math.PI / 2;
      water.position.set(0, 0.04, 32.0);
      venueGroup.add(water);
      const _wm = water; ctx.setActiveWaterMesh(_wm);

      plantTrees(venueGroup, [[-19, -2], [19, -2], [-18, 14], [18, 14]], ['royalPalm', 'ceibo']);
      addInstancedLamps([[-14, 15], [14, 15]]);
    return true;
  }
    if (v === 'feriado_bancario') {
      plazaFloor.material = mats.asphalt;

      const bank = new THREE.Mesh(new THREE.BoxGeometry(36, 10.4, 6.6), mats.stone);
      bank.position.set(0, 5.2, -11.4);
      venueGroup.add(bank);
      for (let i = -3; i <= 3; i++) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.64, 8.8, 14), mats.hospitalWhite);
        col.position.set(i * 4.6, 4.4, -8.0);
        venueGroup.add(col);
      }
      const shutter = new THREE.Mesh(new THREE.BoxGeometry(10.5, 4.6, 0.4), mats.iron);
      shutter.position.set(0, 2.3, -8.1);
      venueGroup.add(shutter);

      addSignboard('CRISIS ECUATORIANA · 1999', 'FERIADO BANCARIO · BÓVEDAS CERRADAS', 0, 8.8, -8.0, 13.6, 1.9, 0, aniso);
      addFlagPole(0, 10.4, -10.5, 4.6);

      addCentralMonolith(mats.gold, 0x16a34a);
      [-12.6, 12.6].forEach((ax) => {
        const atm = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.2, 2.8), mats.blue);
        atm.position.set(ax, 1.6, 5.6);
        venueGroup.add(atm);
      });
      addInstancedLamps([[-15, -2], [15, -2], [-15, 16], [15, 16]]);
    return true;
  }
    if (v === 'mataje_frontera') {
      plazaFloor.material = mats.earthJungle;

      const postL = new THREE.Mesh(new THREE.BoxGeometry(2.2, 7.5, 2.2), mats.stone);
      postL.position.set(-8.5, 3.75, -10.5);
      const postR = new THREE.Mesh(new THREE.BoxGeometry(2.2, 7.5, 2.2), mats.stone);
      postR.position.set(8.5, 3.75, -10.5);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(19.5, 2.4, 2.4), mats.iron);
      lintel.position.set(0, 7.6, -10.5);
      venueGroup.add(postL, postR, lintel);
      addSignboard('FRONTERA NORTE · MEMORIA', 'VOCES DE LA FRONTERA', 0, 7.6, -9.2, 13.2, 1.9, 0, aniso);
      addFlagPole(0, 8.8, -10.5, 4.2);

      const water = new THREE.Mesh(new THREE.PlaneGeometry(80, 32), mats.water);
      water.rotation.x = -Math.PI / 2;
      water.position.set(0, 0.04, 29.5);
      venueGroup.add(water);
      const _wm = water; ctx.setActiveWaterMesh(_wm);

      const deck = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.35, 11.2), mats.asphalt);
      deck.position.set(0, 0.2, 17.5);
      venueGroup.add(deck);
      [-4.9, 4.9].forEach((bx) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.2, 11.2), mats.steel);
        rail.position.set(bx, 1.25, 17.5);
        venueGroup.add(rail);
      });

      plantTrees(venueGroup, [[-20, -2], [-20, 8], [20, -2], [20, 8]], ['mangrove', 'amazonPalm', 'kapok']);
      addInstancedLamps([[-5.2, 12], [5.2, 12]]);
    return true;
  }
    if (v === 'tc_television') {
      plazaFloor.material = mats.asphalt;

      const studio = new THREE.Mesh(new THREE.BoxGeometry(36, 9.6, 6.0), mats.blue);
      studio.position.set(0, 4.8, -11.4);
      const screen = new THREE.Mesh(new THREE.BoxGeometry(16, 4.6, 0.35), mats.windowGlass);
      screen.position.set(0, 4.2, -8.2);
      const onAir = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.1, 0.4), mats.sirenRed);
      onAir.position.set(-12.2, 7.6, -8.2);
      venueGroup.add(studio, screen, onAir);
      sirenLights.push(onAir);

      addSignboard('SEÑAL EN VIVO', 'ESTUDIOS CANAL X · FICCIÓN', 0, 8.2, -8.1, 14, 1.9, 0, aniso);

      // Satellite Broadcast Van on Right (center studio floor stays open for Defense Zone!)
      const van = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.8, 3.4), mats.hospitalWhite);
      van.position.set(14.5, 1.4, 9.6);
      const dish = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.9, 12), mats.steel);
      dish.position.set(14.5, 3.6, 9.6);
      dish.rotation.z = 0.5;
      venueGroup.add(van, dish);

      addInstancedLamps([[-16, -2], [16, -2], [-16, 16], [16, 16]]);
    return true;
  }
    if (v === 'malvinas_guayaquil') {
      plazaFloor.material = mats.grassField;

      const pitchBorder = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.45, 28), mats.whiteLine);
      pitchBorder.rotation.x = -Math.PI / 2;
      pitchBorder.position.set(0, 0.03, 7.5);
      const centerLine = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 16), mats.whiteLine);
      centerLine.rotation.x = -Math.PI / 2;
      centerLine.position.set(0, 0.03, 7.5);
      const northTouch = new THREE.Mesh(new THREE.PlaneGeometry(31, 0.25), mats.whiteLine);
      northTouch.rotation.x = -Math.PI / 2;
      northTouch.position.set(0, 0.03, -0.5);
      const southTouch = new THREE.Mesh(new THREE.PlaneGeometry(31, 0.25), mats.whiteLine);
      southTouch.rotation.x = -Math.PI / 2;
      southTouch.position.set(0, 0.03, 15.5);
      venueGroup.add(pitchBorder, centerLine, northTouch, southTouch);

      [-15.5, 15.5].forEach((gx) => {
        const postN = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.0, 10), mats.hospitalWhite);
        postN.position.set(gx, 1.5, 4.8);
        const postS = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.0, 10), mats.hospitalWhite);
        postS.position.set(gx, 1.5, 10.2);
        const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 5.6, 10), mats.hospitalWhite);
        crossbar.rotation.x = Math.PI / 2;
        crossbar.position.set(gx, 3.0, 7.5);
        venueGroup.add(postN, postS, crossbar);
      });

      // Coastal Guayaquil Houses with Textured Stucco, Balconies, Doors & Corrugated Roofs
      const houseColors = [0xd49b3c, 0x2c6e9b, 0xb84038, 0x387a52, 0xc76832];
      const houseDoorGeo = new THREE.BoxGeometry(1.45, 2.35, 0.18);
      const balconyGeo = new THREE.BoxGeometry(5.6, 0.24, 0.88);
      houseColors.forEach((hex, idx) => {
        const hx = -16 + idx * 8;
        const hHeight = 6.4 + (idx % 2) * 1.4;
        const house = new THREE.Mesh(
          new THREE.BoxGeometry(7.2, hHeight, 5.4),
          new THREE.MeshStandardMaterial({
            color: hex,
            roughness: 0.82,
          }),
        );
        house.position.set(hx, hHeight / 2, -11.4);
        house.castShadow = true;
        venueGroup.add(house);

        const roof = new THREE.Mesh(new THREE.BoxGeometry(7.7, 0.42, 6.0), mats.steel);
        roof.position.set(hx, hHeight + 0.21, -11.4);
        venueGroup.add(roof);

        const door = new THREE.Mesh(houseDoorGeo, mats.wood);
        door.position.set(hx - 1.5, 1.18, -8.68);
        const balcony = new THREE.Mesh(balconyGeo, mats.hospitalWhite);
        balcony.position.set(hx, 3.35, -8.35);
        venueGroup.add(door, balcony);
        addWindowBay(hx + 1.5, 1.8, -8.68, idx % 2 === 0);
        addWindowBay(hx - 1.5, 4.7, -8.68, idx % 2 === 1);
        addWindowBay(hx + 1.5, 4.7, -8.68, true);
      });

      addSignboard('PUERTO SUR · MEMORIA CÍVICA', 'CAMINATA POR LA NIÑEZ Y LA VIDA', 0, 8.8, -8.4, 16, 2.0, 0, aniso);
      addFlagPole(0, 9.4, -10.5, 4.6);

      const altar = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.1, 2.4), mats.hospitalWhite);
      altar.position.set(0, 0.55, 14.6);
      venueGroup.add(altar);
      [-1.3, -0.45, 0.45, 1.3].forEach((cx) => {
        const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.7, 10), mats.gold);
        candle.position.set(cx, 1.45, 14.6);
        const flame = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), mats.fireGlow);
        flame.position.set(cx, 1.9, 14.6);
        flickeringFlames.push(flame);
        venueGroup.add(candle, flame);
      });

      plantTrees(venueGroup, [[-21, 0], [21, 0], [-21, 15], [21, 15]], ['coconut', 'ceibo']);
      addInstancedLamps([[-15, -3], [15, -3], [-15, 17], [15, 17]]);
    return true;
  }
    if (v === 'galapagos_tortugas') {
      // PARQUE NACIONAL GALÁPAGOS — PLAYA Y TORTUGAS GIGANTES
      plazaFloor.material = new THREE.MeshStandardMaterial({ color: 0xf3dfb6, roughness: 0.92 });
      // Turquoise ocean on south edge
      const _wm = new THREE.Mesh(new THREE.PlaneGeometry(80, 32), mats.water); ctx.setActiveWaterMesh(_wm);
      _wm.rotation.x = -Math.PI / 2;
      _wm.position.set(0, 0.04, 28.5);
      venueGroup.add(_wm);
      for (const [i, [rx, rz, rs]] of [[-13, 6, 1.8], [13, 6, 1.9], [-18, -6, 3.2], [18, -6, 3.0], [0, -13, 4.5]].entries()) {
        const rock = createRockMesh('lava', i % 2, 8);
        rock.position.set(rx, 0, rz);
        rock.scale.set(rs * 1.2, rs * 0.95, rs);
        rock.rotation.y = i * 1.3;
        venueGroup.add(rock);
      }
      for (const [i, [tx, tz, rot]] of [[-7, -5.5, 0.6], [7.5, -6.0, -0.8], [14, 11.5, -2.2]].entries()) {
        const tortoise = createTortoise(i);
        tortoise.root.position.set(tx, 0, tz);
        tortoise.root.rotation.y = rot;
        tortoise.root.userData.dynamic = true;
        venueGroup.add(tortoise.root);
        ambientAnimals.push((t) => {
          tortoise.head.rotation.x = Math.max(0, Math.sin(t * 0.21 + i * 2.2)) * 0.75;
          tortoise.head.rotation.y = Math.sin(t * 0.33 + i) * 0.3;
        });
      }
      const perch = new THREE.Raycaster(new THREE.Vector3(-13, 8, 6), new THREE.Vector3(0, -1, 0));
      venueGroup.updateMatrixWorld(true);
      const perchY = perch.intersectObjects(venueGroup.children, false)[0]?.point.y ?? 0;
      for (const [i, [ix, iy, iz, rot]] of [[-13, perchY, 6, 1.9], [-10.4, 0, 8.4, 0.7], [10.4, 0, 7.4, -0.9], [-4.5, 0, 11.6, 2.8]].entries()) {
        addAmbient(createMarineIguana(i), ix, iy, iz, rot);
      }
      for (const [i, [bx, bz, rot]] of [[-9.5, 11.2, 0.4], [-8.4, 11.9, -0.7], [9.6, 11.4, -0.3], [17, 4, -1.4]].entries()) {
        addAmbient(createBooby(i), bx, 0, bz, rot);
      }
      addSignboard('ISLAS ENCANTADAS · 1959', 'PARQUE NACIONAL GALÁPAGOS', 0, 6.2, -10.5, 14, 1.9, 0, aniso);
      plantTrees(venueGroup, [[-19, 1], [19, 1], [-16, 11], [16, 8]], ['scalesia', 'cactus']);
    return true;
  }
    if (v === 'las_penas_guayaquil') {
      // LAS PEÑAS / CERRO SANTA ANA — GUAYAQUIL
      plazaFloor.material = mats.cobble;
      const houseColors = [0xfacc15, 0x38bdf8, 0xfb7185, 0x34d399, 0xfb923c, 0xa78bfa];
      for (let i = 0; i < 6; i++) {
        const z = -4 + i * 4.5;
        for (const side of [-1, 1]) {
          const hm = new THREE.MeshStandardMaterial({ color: houseColors[(i + (side > 0 ? 3 : 0)) % houseColors.length], roughness: 0.78 });
          const house = new THREE.Mesh(new THREE.BoxGeometry(8, 7 + (i % 2) * 2, 4.1), hm);
          house.position.set(side * 14.5, (7 + (i % 2) * 2) / 2, z);
          venueGroup.add(house);
        }
      }
      // Iconic blue-and-white Lighthouse at the top!
      const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 14, 14), mats.hospitalWhite);
      lhBase.position.set(0, 7, -12.5);
      const lhStripe = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.85, 3.2, 14), mats.blue);
      lhStripe.position.set(0, 9.5, -12.5);
      const lhLamp = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 2.0, 12), mats.lampGlow);
      lhLamp.position.set(0, 15.0, -12.5);
      const lhRoof = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.4, 12), mats.blue);
      lhRoof.position.set(0, 17.2, -12.5);
      venueGroup.add(lhBase, lhStripe, lhLamp, lhRoof);
      addSignboard('444 ESCALONES · GUAYAQUIL', 'LAS PEÑAS · CERRO SANTA ANA', 0, 5.2, -9.2, 14, 1.7, 0, aniso);
      addInstancedLamps([[-8.5, 0], [8.5, 0], [-8.5, 12], [8.5, 12]]);
    return true;
  }
  return false;
}
