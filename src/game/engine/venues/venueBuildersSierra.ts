import * as THREE from 'three';
import type { VenueTheme } from '../../types';
import { getColonialPlazaKit, getPlazaPaths } from '../colonialPlaza';
import { createDiabloPillaroMask } from '../glbExpansion';
import { plantTrees } from '../flora';
import { createSingleTree } from '../flora';
import { createRoseWindowTexture } from '../textures';
import type { VenueBuildContext } from './venueContext';

export function buildSierraVenue(v: VenueTheme, ctx: VenueBuildContext): boolean {
  const {
    aniso, decorOnly, venueGroup, plazaFloor, mats, roofPhotoBase,
    carondeletStucco, waterBump, activeSignTextures,
    surroundings, sirenLights, flickeringFlames,
    addAmbient, addSignboard, addFlagPole, addInstancedLamps,
    addAndeanBackdrop, addWindowBay, addPoliceCar, addCentralMonolith, addFlamePile,
  } = ctx;
  void decorOnly; void surroundings; void sirenLights; void flickeringFlames;
  void addAmbient; void addPoliceCar; void addCentralMonolith; void addFlamePile;
  void addWindowBay; void addFlagPole; void addAndeanBackdrop;

    if (v === 'carondelet' || v === 'gradas_garcia_moreno') {
      plazaFloor.material = mats.cobble;
      const is1875 = v === 'gradas_garcia_moreno';

      // Main Palacio de Carondelet Colonial Facade
      const mainBlock = new THREE.Mesh(
        new THREE.BoxGeometry(38, 10.0, 6.6),
        is1875 ? mats.warmStucco : mats.stucco,
      );
      mainBlock.position.set(0, 5.0, -11.6);
      mainBlock.castShadow = true;
      mainBlock.receiveShadow = true;
      venueGroup.add(mainBlock);

      // Clean Pitched Terracotta Colonial Roof + Stone Cornice (strictly above y = 10.1)
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(38.8, 0.46, 7.6), mats.stone);
      cornice.position.set(0, 10.15, -11.5);
      const roofFront = new THREE.Mesh(new THREE.BoxGeometry(39.4, 0.32, 4.4), mats.terracotta);
      roofFront.position.set(0, 11.15, -9.65);
      roofFront.rotation.x = 0.42;
      const roofBack = new THREE.Mesh(new THREE.BoxGeometry(39.4, 0.32, 4.4), mats.terracotta);
      roofBack.position.set(0, 11.15, -13.55);
      roofBack.rotation.x = -0.42;
      const roofRidge = new THREE.Mesh(new THREE.BoxGeometry(39.5, 0.34, 0.55), mats.terracotta);
      roofRidge.position.set(0, 12.05, -11.6);
      venueGroup.add(cornice, roofFront, roofBack, roofRidge);

      // Grand Stone Staircase
      for (let s = 0; s < 4; s++) {
        const step = new THREE.Mesh(
          new THREE.BoxGeometry(17 - s * 1.3, 0.24, 2.4 - s * 0.4),
          mats.stone,
        );
        step.position.set(0, 0.12 + s * 0.22, -7.0 - s * 0.42);
        step.receiveShadow = true;
        venueGroup.add(step);
      }

      // Arched Colonnade + Recessed Mullioned Upper Windows
      for (let i = -4; i <= 4; i++) {
        const cx = i * 4.0;
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 0.95), mats.stone);
        plinth.position.set(cx, 0.28, -7.85);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 4.2, 12), mats.stucco);
        col.position.set(cx, 2.5, -7.85);
        col.castShadow = true;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.32, 0.98), mats.stone);
        cap.position.set(cx, 4.65, -7.85);
        venueGroup.add(plinth, col, cap);
        addWindowBay(cx, 7.1, -8.25, i % 2 === 0);
      }

      // Presidential Balcony with Wrought-Iron Railings
      const balcony = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.36, 1.85), mats.stone);
      balcony.position.set(0, 4.82, -7.4);
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.1, 0.1), mats.iron);
      railTop.position.set(0, 5.75, -6.55);
      venueGroup.add(balcony, railTop);
      for (let bx = -5.6; bx <= 5.6; bx += 0.8) {
        const baluster = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), mats.iron);
        baluster.position.set(bx, 5.3, -6.55);
        venueGroup.add(baluster);
      }

      // Plaza Grande dressing: painted colonial house rows, stone walkways, bunting,
      // benches, planters, flowerbeds and vendor stalls (built once, reused).
      venueGroup.add(
        getColonialPlazaKit({ wood: mats.wood, iron: mats.iron, stone: mats.stone, terracotta: roofPhotoBase }, aniso),
        getPlazaPaths(aniso),
      );

      addSignboard(
        is1875 ? 'QUITO · 1875' : 'QUITO · 1830',
        is1875 ? 'GRADAS DE CARONDELET' : 'PALACIO DE CARONDELET',
        0,
        9.15,
        -8.2,
        10.5,
        1.85,
        0,
        aniso,
      );
      addFlagPole(0, 11.8, -10.6, 5.2);
      addCentralMonolith(mats.stone, is1875 ? 0xd62828 : 0xe6b82e);
      addAndeanBackdrop(0x5d7d99, true);
      addInstancedLamps([[-14, -3], [14, -3], [-14, 15], [14, 15]]);
      plantTrees(
        venueGroup,
        [[-20, 18], [20, 18], [-21, -4], [21, -4], [-23.4, 4.6], [23.4, 4.6], [-23.4, 12.6], [23.4, 12.6]],
        ['arupo', 'capuli'],
      );
    return true;
  }
    if (v === 'chimbacalle_tren') {
      plazaFloor.material = mats.earthJungle;

      const station = new THREE.Mesh(new THREE.BoxGeometry(32, 8.4, 6.2), mats.warmStucco);
      station.position.set(0, 4.2, -11.4);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(33.4, 0.9, 7.6), mats.terracotta);
      roof.position.set(0, 8.8, -11.4);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(32, 0.35, 4.4), mats.iron);
      canopy.position.set(0, 5.0, -7.4);
      venueGroup.add(station, roof, canopy);
      [-10, -5, 5, 10].forEach((wx) => addWindowBay(wx, 6.4, -8.25, true));
      addSignboard('FERROCARRIL TRANSANDINO', 'ESTACIÓN DE CHIMBACALLE · 1895', 0, 7.4, -8.2, 12.4, 1.9, 0, aniso);
      addFlagPole(0, 9.2, -10.5, 4.5);

      for (const rz of [8.5, 11.2]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(46, 0.14, 0.22), mats.steel);
        rail.position.set(0, 0.08, rz);
        venueGroup.add(rail);
      }
      for (let tx = -20; tx <= 20; tx += 1.8) {
        const tie = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 3.4), mats.wood);
        tie.position.set(tx, 0.04, 9.85);
        venueGroup.add(tie);
      }

      // Detailed Steam Locomotive
      const loco = new THREE.Group();
      loco.position.set(-11.0, 0, 9.85);
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.55, 2.5), mats.iron);
      chassis.position.set(0, 0.85, 0);
      const boiler = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 4.4, 16), mats.iron);
      boiler.rotation.z = Math.PI / 2;
      boiler.position.set(0.7, 1.95, 0);
      const brassBand = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.2, 16), mats.gold);
      brassBand.rotation.z = Math.PI / 2;
      brassBand.position.set(1.6, 1.95, 0);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.2, 2.65), mats.red);
      cab.position.set(-2.1, 2.2, 0);
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 1.45, 10), mats.gold);
      stack.position.set(2.3, 3.2, 0);
      loco.add(chassis, boiler, brassBand, cab, stack);
      venueGroup.add(loco);

      const crate1 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.4, 3.0), mats.wood);
      crate1.position.set(10.5, 1.2, 10.8);
      venueGroup.add(crate1);

      addAndeanBackdrop(0x567794, true);
      addInstancedLamps([[-16, -2], [16, -2], [-16, 15], [16, 15]]);
      plantTrees(venueGroup, [[-22, 16], [22, 16], [-22, -2], [22, -2]], ['eucalyptus', 'alder']);
    return true;
  }
    if (v === 'laguna_yambo_avc') {
      plazaFloor.material = mats.earthJungle;

      const wall = new THREE.Mesh(new THREE.BoxGeometry(32, 7.2, 5.2), mats.stone);
      wall.position.set(0, 3.6, -11.4);
      venueGroup.add(wall);
      addSignboard('COTOPAXI · 1984–1988', 'LAGUNA DE YAMBO · VERDAD Y JUSTICIA', 0, 5.5, -8.7, 13.6, 1.9, 0, aniso);
      addFlagPole(0, 7.2, -10.5, 4.4);

      const water = new THREE.Mesh(new THREE.PlaneGeometry(80, 32), mats.water);
      water.rotation.x = -Math.PI / 2;
      water.position.set(0, 0.05, 28.5);
      venueGroup.add(water);
      const _wm = water; ctx.setActiveWaterMesh(_wm);

      const pier = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.36, 9.8), mats.wood);
      pier.position.set(0, 0.2, 16.5);
      venueGroup.add(pier);
      [-2.6, 2.6].forEach((px) => {
        for (let pz = 12.5; pz <= 20.5; pz += 2.6) {
          const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.2, 8), mats.wood);
          piling.position.set(px, 0.55, pz);
          venueGroup.add(piling);
        }
      });

      addPoliceCar(-16.5, -3.0, 0.45);
      addAndeanBackdrop(0x4c6075, false);
      plantTrees(venueGroup, [[-21, 5], [21, 5], [-19, -5], [19, -5]], ['eucalyptus', 'alder']);
      addInstancedLamps([[-3.0, 12.5], [3.0, 12.5]]);
    return true;
  }
    if (v === 'hospital_30s') {
      plazaFloor.material = mats.asphalt;

      const hosp = new THREE.Mesh(new THREE.BoxGeometry(38, 10.6, 6.6), mats.hospitalWhite);
      hosp.position.set(0, 5.3, -11.4);
      const band = new THREE.Mesh(new THREE.BoxGeometry(38.2, 1.1, 6.7), mats.blue);
      band.position.set(0, 4.6, -11.4);
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.2, 0.3), mats.red);
      crossV.position.set(-13.2, 7.6, -8.0);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.95, 0.3), mats.red);
      crossH.position.set(-13.2, 7.6, -8.0);
      const balcony = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.4, 1.85), mats.stone);
      balcony.position.set(0, 5.4, -7.6);
      venueGroup.add(hosp, band, crossV, crossH, balcony);
      [-8, 8, 14].forEach((wx) => addWindowBay(wx, 7.5, -8.08, false));

      // Flanking Ambulance / Security Barricades (matches updated colliders, keeping center open for Defense Zone!)
      [-13.6, 13.6].forEach((bx) => {
        const block = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.4, 3.4), mats.stone);
        block.position.set(bx, 0.7, 9.35);
        venueGroup.add(block);
      });

      addSignboard('30 DE SEPTIEMBRE · 2010', 'HOSPITAL DE LA POLICÍA NACIONAL', 0, 8.6, -8.0, 13.5, 1.9, 0, aniso);
      addPoliceCar(-14.5, -3.5, 0.3);
      addPoliceCar(14.5, -3.5, -0.35);
      addAndeanBackdrop(0x746760, false);
      addInstancedLamps([[-16, 4], [16, 4], [-16, 16], [16, 16]]);
    return true;
  }
    if (v === 'arbolito_paro') {
      plazaFloor.material = mats.grassField;

      const asamblea = new THREE.Mesh(new THREE.BoxGeometry(38, 9.6, 6.6), mats.stone);
      asamblea.position.set(0, 4.8, -11.4);
      const mural = new THREE.Mesh(new THREE.BoxGeometry(22, 4.2, 0.35), mats.terracotta);
      mural.position.set(0, 5.2, -8.0);
      venueGroup.add(asamblea, mural);
      addSignboard('PARO NACIONAL · 2019 / 2022', 'PARQUE EL ARBOLITO · QUITO', 0, 8.5, -8.0, 14, 1.9, 0, aniso);
      addFlagPole(0, 9.6, -10.5, 4.8);

      // Solidarity Tents flanking center (center stays open for Defense Zone!)
      [-11.8, 11.8].forEach((tx, idx) => {
        const tent = new THREE.Mesh(
          new THREE.ConeGeometry(2.6, 3.2, 4),
          idx === 0 ? mats.blue : mats.red,
        );
        tent.position.set(tx, 1.6, 12.3);
        tent.rotation.y = Math.PI / 4;
        venueGroup.add(tent);
      });

      addAndeanBackdrop(0x56697a, true);
      plantTrees(venueGroup, [[-20, -2], [20, -2], [-20, 16], [20, 16]], ['eucalyptus', 'arupo']);
      addInstancedLamps([[-14, 4], [14, 4]]);
    return true;
  }
    if (v === 'escuela_policia') {
      plazaFloor.material = mats.asphalt;

      const wall = new THREE.Mesh(new THREE.BoxGeometry(38, 7.6, 4.6), mats.hospitalWhite);
      wall.position.set(0, 3.8, -11.4);
      const gate = new THREE.Mesh(new THREE.BoxGeometry(9.2, 5.6, 1.0), mats.iron);
      gate.position.set(0, 2.8, -8.9);
      const garita = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.4, 3.8), mats.stone);
      garita.position.set(-10.5, 2.2, -8.5);
      venueGroup.add(wall, gate, garita);

      addSignboard('MEMORIA CÍVICA', 'VIGILIA POR LA VERDAD Y LA JUSTICIA', 0, 6.9, -8.9, 14.5, 1.9, 0, aniso);
      addCentralMonolith(mats.purple, 0xc084fc);
      addPoliceCar(14.5, -4.0, -0.35);
      addAndeanBackdrop(0x5b5173, false);
      addInstancedLamps([[-14, 2], [14, 2], [-14, 16], [14, 16]]);
    return true;
  }
    if (v === 'quitofest_bicentenario') {
      plazaFloor.material = mats.asphalt;

      const stageDeck = new THREE.Mesh(new THREE.BoxGeometry(34, 2.2, 7.5), mats.stageDark);
      stageDeck.position.set(0, 1.1, -11.4);
      const rigWall = new THREE.Mesh(new THREE.BoxGeometry(32, 9.5, 1.2), mats.red);
      rigWall.position.set(0, 6.2, -14.6);
      const trussTop = new THREE.Mesh(new THREE.BoxGeometry(35, 1.0, 7.8), mats.iron);
      trussTop.position.set(0, 10.8, -11.4);
      venueGroup.add(stageDeck, rigWall, trussTop);

      addSignboard('PARQUE BICENTENARIO · NOCHE DE APAGONES', 'QUITOROCK · LOLABUMBUM', 0, 7.8, -13.8, 15, 2.0, 0, aniso);
      addFlagPole(15, 2.2, -10.5, 5.2);

      [-13.1, 13.1].forEach((sx) => {
        const spk = new THREE.Mesh(new THREE.BoxGeometry(3.0, 6.8, 2.8), mats.stageDark);
        spk.position.set(sx, 3.4, 0.15);
        const woofer = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.2, 14), mats.gold);
        woofer.rotation.x = Math.PI / 2;
        woofer.position.set(sx, 4.6, 1.6);
        venueGroup.add(spk, woofer);
      });

      const foh = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.4, 2.8), mats.iron);
      foh.position.set(0, 1.2, 11.5);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.4, 3.4), mats.gold);
      canopy.position.set(0, 3.6, 11.5);
      venueGroup.add(foh, canopy);

      addAndeanBackdrop(0x28324c, false);
      addInstancedLamps([[-18, 14], [18, 14]]);
    return true;
  }
    if (v === 'taller_guayasamin_1950') {
      // INTERIOR DE LA CASA EN QUITO FRENTE A LA BASÍLICA (7 NOV 1950 — TERTULIA DE LA VASIJA DE BARRO)
      plazaFloor.material = new THREE.MeshStandardMaterial({
        color: 0x5c3a21,
        roughness: 0.72,
        metalness: 0.06,
      });

      const adobeMat = new THREE.MeshStandardMaterial({ color: 0xe6d5b8, roughness: 0.9 });
      const wainscotMat = new THREE.MeshStandardMaterial({ color: 0x3f2414, roughness: 0.75 });
      const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xa84c28, roughness: 0.62, metalness: 0.08 });
      const velvetMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.85 });
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, metalness: 0.82, roughness: 0.28 });
      const candleGlow = new THREE.MeshBasicMaterial({ color: 0xffd27d });

      // Alfombra andina central tejida
      const rugOuter = new THREE.Mesh(
        new THREE.BoxGeometry(11.5, 0.05, 13.0),
        new THREE.MeshStandardMaterial({ color: 0x7c1d24, roughness: 0.95 }),
      );
      rugOuter.position.set(0, 0.03, 6.2);
      const rugInner = new THREE.Mesh(
        new THREE.BoxGeometry(9.2, 0.06, 10.6),
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.94 }),
      );
      rugInner.position.set(0, 0.035, 6.2);
      venueGroup.add(rugOuter, rugInner);

      // Paredes laterales coloniales (Este y Oeste) con zócalo de madera y apliques cálidos
      for (const side of [-1, 1]) {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.9, 9.5, 30), adobeMat);
        wall.position.set(side * 18.2, 4.75, 6.0);
        wall.receiveShadow = true;
        const wainscot = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.2, 30), wainscotMat);
        wainscot.position.set(side * 18.1, 1.1, 6.0);
        venueGroup.add(wall, wainscot);

        // Apliques coloniales con luz cálida
        for (const wz of [-3, 6, 14]) {
          const sconce = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.65, 8), brassMat);
          sconce.position.set(side * 17.55, 4.2, wz);
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), candleGlow);
          bulb.position.set(side * 17.45, 4.65, wz);
          venueGroup.add(sconce, bulb);
        }
      }

      // Pared Norte con 3 grandes ventanales arqueados mirando hacia la Basílica del Voto Nacional de noche!
      for (const px of [-14.2, -5.5, 5.5, 14.2]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 9.5, 0.95), adobeMat);
        pillar.position.set(px, 4.75, -8.4);
        const base = new THREE.Mesh(new THREE.BoxGeometry(3.55, 2.2, 1.05), wainscotMat);
        base.position.set(px, 1.1, -8.4);
        venueGroup.add(pillar, base);
      }
      const northLintel = new THREE.Mesh(new THREE.BoxGeometry(37.2, 2.2, 1.0), adobeMat);
      northLintel.position.set(0, 8.4, -8.4);
      const northSill = new THREE.Mesh(new THREE.BoxGeometry(37.2, 1.6, 1.05), wainscotMat);
      northSill.position.set(0, 0.8, -8.4);
      venueGroup.add(northLintel, northSill);

      // Vigas de madera colonial en el techo + gran lámpara de bronce central (araña)
      for (const bz of [-5, 1, 7, 13]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(36.5, 0.45, 0.55), wainscotMat);
        beam.position.set(0, 9.2, bz);
        venueGroup.add(beam);
      }
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 6), brassMat);
      chain.position.set(0, 7.9, 6.5);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.09, 8, 24), brassMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 6.7, 6.5);
      venueGroup.add(chain, ring);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const c = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), candleGlow);
        c.position.set(Math.cos(a) * 1.75, 6.95, 6.5 + Math.sin(a) * 1.75);
        venueGroup.add(c);
      }
      const warmLamp = new THREE.PointLight(0xffb86c, 2.6, 36, 1.3);
      warmLamp.position.set(0, 6.5, 6.5);
      venueGroup.add(warmLamp);

      // CABALLETE DE GUAYASAMÍN CON EL CUADRO «EL ORIGEN» (textura artística procedural en canvas)
      const easelGroup = new THREE.Group();
      easelGroup.position.set(0, 0, -6.2);
      for (const lx of [-0.95, 0.95]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.6, 0.12), wainscotMat);
        leg.position.set(lx, 1.8, 0.25);
        leg.rotation.x = -0.14;
        easelGroup.add(leg);
      }
      const backLeg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.5, 0.12), wainscotMat);
      backLeg.position.set(0, 1.7, -0.75);
      backLeg.rotation.x = 0.28;
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.14, 0.28), wainscotMat);
      shelf.position.set(0, 1.45, 0.35);
      easelGroup.add(backLeg, shelf);

      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 320;
      const ctx2d = canvas.getContext('2d');
      if (ctx2d) {
        const grad = ctx2d.createLinearGradient(0, 0, 0, 320);
        grad.addColorStop(0, '#1e1b2e');
        grad.addColorStop(0.55, '#5c2d16');
        grad.addColorStop(1, '#26140c');
        ctx2d.fillStyle = grad;
        ctx2d.fillRect(0, 0, 256, 320);
        // Silueta expresionista de vasija de barro luminosa y semilla de origen
        ctx2d.fillStyle = '#c2592b';
        ctx2d.beginPath();
        ctx2d.ellipse(128, 195, 76, 88, 0, 0, Math.PI * 2);
        ctx2d.fill();
        ctx2d.fillStyle = '#8f3918';
        ctx2d.fillRect(92, 92, 72, 30);
        ctx2d.strokeStyle = '#facc15';
        ctx2d.lineWidth = 6;
        ctx2d.beginPath();
        ctx2d.arc(128, 195, 44, 0.3, Math.PI * 1.7);
        ctx2d.stroke();
        ctx2d.fillStyle = '#fde68a';
        ctx2d.beginPath();
        ctx2d.arc(128, 192, 22, 0, Math.PI * 2);
        ctx2d.fill();
      }
      const paintingTex = new THREE.CanvasTexture(canvas);
      paintingTex.colorSpace = THREE.SRGBColorSpace;
      activeSignTextures.push(paintingTex);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.55, 3.05, 0.12), brassMat);
      frame.position.set(0, 3.0, 0.16);
      frame.rotation.x = -0.1;
      const artMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(2.25, 2.75),
        new THREE.MeshStandardMaterial({ map: paintingTex, roughness: 0.5 }),
      );
      artMesh.position.set(0, 3.0, 0.24);
      artMesh.rotation.x = -0.1;
      easelGroup.add(frame, artMesh);
      venueGroup.add(easelGroup);

      // PEDESTAL CENTRAL CON LA VASIJA DE BARRO ESCULPIDA (LatheGeometry) Y VELAS
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 1.25, 16), wainscotMat);
      ped.position.set(0, 0.625, 6.5);
      ped.castShadow = true;
      const vaseProfile = [
        new THREE.Vector2(0.01, 0.0),
        new THREE.Vector2(0.45, 0.05),
        new THREE.Vector2(0.78, 0.45),
        new THREE.Vector2(0.84, 0.95),
        new THREE.Vector2(0.52, 1.35),
        new THREE.Vector2(0.36, 1.55),
        new THREE.Vector2(0.52, 1.78),
        new THREE.Vector2(0.44, 1.82),
      ];
      const vase = new THREE.Mesh(new THREE.LatheGeometry(vaseProfile, 24), terracottaMat);
      vase.position.set(0, 1.25, 6.5);
      vase.castShadow = true;
      venueGroup.add(ped, vase);

      // Velas cálidas alrededor de la vasija
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const cx = Math.cos(a) * 0.92;
        const cz = 6.5 + Math.sin(a) * 0.92;
        const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.28, 8), adobeMat);
        wax.position.set(cx, 1.39, cz);
        const flame = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), candleGlow);
        flame.position.set(cx, 1.58, cz);
        venueGroup.add(wax, flame);
      }

      // BIBLIOTECA COLONIAL (Oeste — donde Carrera Andrade toma el libro de Marcel Proust)
      const bookcase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.4, 5.2), wainscotMat);
      bookcase.position.set(-16.9, 2.2, 1.5);
      venueGroup.add(bookcase);
      const bookColors = [0xb91c1c, 0x1d4ed8, 0xd97706, 0x15803d, 0x7c3aed, 0x92400e];
      for (let shelfIdx = 0; shelfIdx < 4; shelfIdx++) {
        for (let b = 0; b < 9; b++) {
          const bk = new THREE.Mesh(
            new THREE.BoxGeometry(0.42, 0.62, 0.38),
            new THREE.MeshStandardMaterial({ color: bookColors[(shelfIdx * 3 + b) % bookColors.length], roughness: 0.8 }),
          );
          bk.position.set(-16.45, 0.85 + shelfIdx * 0.95, -0.5 + b * 0.48);
          venueGroup.add(bk);
        }
      }

      // SOFÁS BOHEMIOS, MESAS DE TERTULIA Y GUITARRAS ACÚSTICAS
      for (const [sx, sz, rot] of [[15.8, 1.5, -Math.PI / 2], [15.0, 11.5, -Math.PI * 0.65], [-14.2, 11.5, Math.PI * 0.65]] as Array<[number, number, number]>) {
        const sofa = new THREE.Group();
        sofa.position.set(sx, 0, sz);
        sofa.rotation.y = rot;
        const seat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.65, 1.25), velvetMat);
        seat.position.set(0, 0.45, 0);
        const back = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.25, 0.35), velvetMat);
        back.position.set(0, 1.0, -0.48);
        sofa.add(seat, back);
        venueGroup.add(sofa);
      }
      // Guitarra criolla junto al puesto de Benítez y Valencia
      const gBody = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.16, 14), terracottaMat);
      gBody.rotation.x = Math.PI / 2;
      gBody.position.set(2.4, 0.72, 10.4);
      const gNeck = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.95, 0.08), wainscotMat);
      gNeck.position.set(2.4, 1.45, 10.35);
      venueGroup.add(gBody, gNeck);

      addSignboard('QUITO · 7 DE NOVIEMBRE DE 1950', 'TERTULIA DE LA VASIJA DE BARRO', 0, 7.6, -7.8, 12.5, 1.5, 0, aniso);
    return true;
  }
    if (v === 'basilica_quito') {
      // BASÍLICA DEL VOTO NACIONAL — QUITO (NEOGÓTICA)
      plazaFloor.material = mats.cobble;
      const stoneDark = new THREE.MeshStandardMaterial({ color: 0x6b6760, roughness: 0.86 });
      const nave = new THREE.Mesh(new THREE.BoxGeometry(22, 16, 12), stoneDark);
      nave.position.set(0, 8, -16);
      nave.castShadow = true;
      venueGroup.add(nave);
      // Twin Neo-Gothic Towers with pointed spires & golden crosses
      for (const tx of [-8.2, 8.2]) {
        const tower = new THREE.Mesh(new THREE.BoxGeometry(5.2, 26, 5.2), stoneDark);
        tower.position.set(tx, 13, -12.2);
        tower.castShadow = true;
        const spire = new THREE.Mesh(new THREE.ConeGeometry(3.4, 11, 4), stoneDark);
        spire.position.set(tx, 31.5, -12.2);
        spire.rotation.y = Math.PI / 4;
        const cross = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.4, 0.35), mats.gold);
        cross.position.set(tx, 38, -12.2);
        const crossBar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.35, 0.35), mats.gold);
        crossBar.position.set(tx, 38.4, -12.2);
        // Gothic arched window slot
        const arch = new THREE.Mesh(new THREE.BoxGeometry(1.6, 5.2, 0.3), mats.warmWindowGlow);
        arch.position.set(tx, 17, -9.5);
        venueGroup.add(tower, spire, cross, crossBar, arch);
      }
      // Glowing Rose Window in center
      const roseTex = createRoseWindowTexture();
      activeSignTextures.push(roseTex);
      const rose = new THREE.Mesh(
        new THREE.CircleGeometry(2.9, 24),
        new THREE.MeshBasicMaterial({ map: roseTex }),
      );
      rose.position.set(0, 12.2, -9.85);
      venueGroup.add(rose);
      // Central portal & grand steps
      const portal = new THREE.Mesh(new THREE.BoxGeometry(4.2, 6.2, 0.6), mats.wood);
      portal.position.set(0, 3.1, -9.9);
      venueGroup.add(portal);
      for (let s = 0; s < 4; s++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(24 - s * 1.2, 0.25, 1.4), mats.stone);
        step.position.set(0, 0.12 + s * 0.22, -7.2 - s * 0.9);
        venueGroup.add(step);
      }
      addSignboard('QUITO · PATRIMONIO CULTURAL', 'BASÍLICA DEL VOTO NACIONAL', 0, 17.5, -9.8, 12, 1.7, 0, aniso);
      addInstancedLamps([[-14, -2], [14, -2], [-14, 15], [14, 15]]);
      plantTrees(venueGroup, [[-19, 2], [19, 2], [-19, 14], [19, 14]], ['arupo', 'capuli']);
    return true;
  }
    if (v === 'panecillo_quito') {
      // EL PANECILLO — QUITO (VIRGEN ALADA Y MIRADOR)
      plazaFloor.material = mats.cobble;
      const plazaDisk = new THREE.Mesh(new THREE.CylinderGeometry(18, 22, 0.25, 32), mats.stone);
      plazaDisk.position.set(0, -0.05, 6);
      venueGroup.add(plazaDisk);
      // Monumental Pedestal & Winged Virgin Statue (silver-aluminum finish)
      const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.4, 3.5, 12), mats.stone);
      pedBase.position.set(0, 1.75, -10.5);
      const pedMid = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.2, 6.5, 12), mats.stone);
      pedMid.position.set(0, 6.75, -10.5);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(2.0, 16, 12), mats.steel);
      globe.position.set(0, 11.4, -10.5);
      const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.78, roughness: 0.25, envMapIntensity: 1.4 });
      const robe = new THREE.Mesh(new THREE.ConeGeometry(1.85, 8.8, 14), silverMat);
      robe.position.set(0, 16.8, -10.5);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.82, 12, 10), silverMat);
      head.position.set(0, 21.8, -10.5);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.1, 8, 20), mats.gold);
      halo.position.set(0, 22.4, -10.5);
      // Wide iconic wings!
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.2, 0.3), silverMat);
        wing.position.set(side * 2.9, 18.8, -11.4);
        wing.rotation.z = side * 0.48;
        wing.rotation.y = side * -0.25;
        venueGroup.add(wing);
      }
      venueGroup.add(pedBase, pedMid, globe, robe, head, halo);
      // Central decorative mirador planter (matches collider)
      const planter = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.1, 0.85, 16), mats.stone);
      planter.position.set(0, 0.42, 11.5);
      const flowers = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 0.35, 14), mats.grassField);
      flowers.position.set(0, 0.9, 11.5);
      venueGroup.add(planter, flowers);
      // Mirador perimeter railing (removed when the walkable HD Panecillo hill is mounted behind it)
      for (let i = -20; i <= 20; i += 2.5) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 0.16), mats.iron);
        rail.position.set(i, 0.5, -6.8);
        rail.userData.replacedByLandmark = true;
        venueGroup.add(rail);
      }
      addSignboard('MIRADOR DE QUITO · 1975', 'EL PANECILLO · VIRGEN ALADA', 0, 5.2, -7.2, 11, 1.5, 0, aniso);
      addInstancedLamps([[-12, -4], [12, -4], [-14, 10], [14, 10]]);
    return true;
  }
    if (v === 'mitad_del_mundo') {
      // MITAD DEL MUNDO — QUITO (MONUMENTO Y LÍNEA 0°00'00")
      plazaFloor.material = mats.cobble;
      // Iconic yellow equatorial line crossing the entire plaza!
      const eqLine = new THREE.Mesh(new THREE.PlaneGeometry(50, 0.55), mats.gold);
      eqLine.rotation.x = -Math.PI / 2;
      eqLine.position.set(0, 0.035, 10.5);
      venueGroup.add(eqLine);
      // Monumental truncated pyramid in the center (matches collider)
      const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.8, 7.2), mats.stone);
      base.position.set(0, 0.9, 10.5);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 3.2, 14.5, 4), mats.stone);
      shaft.rotation.y = Math.PI / 4;
      shaft.position.set(0, 9.0, 10.5);
      shaft.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 3.2), mats.stone);
      cap.position.set(0, 16.6, 10.5);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(2.1, 16, 12), mats.gold);
      globe.position.set(0, 19.2, 10.5);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.14, 8, 24), mats.gold);
      ring.position.set(0, 19.2, 10.5);
      ring.rotation.x = Math.PI * 0.35;
      // Fallback centrepiece: hidden once the walkable HD monument is mounted behind the plaza.
      for (const m of [base, shaft, cap, globe, ring]) m.userData.replacedByLandmark = true;
      venueGroup.add(base, shaft, cap, globe, ring);
      addSignboard('LATITUD 0° 00\' 00"', 'MITAD DEL MUNDO · QUITO', 0, 6.2, -10.0, 14, 1.8, 0, aniso);
      addInstancedLamps([[-14, 2], [14, 2], [-14, 16], [14, 16]]);
      plantTrees(venueGroup, [[-19, -2], [19, -2], [-19, 14], [19, 14]], ['eucalyptus', 'capuli']);
    return true;
  }
    if (v === 'catedral_cuenca') {
      // CATEDRAL NUEVA DE CUENCA — 3 CÚPULAS CELESTES
      plazaFloor.material = mats.cobble;
      const brickMat = new THREE.MeshStandardMaterial({ color: 0x9b4436, roughness: 0.84 });
      const domeBlue = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.22, metalness: 0.35, envMapIntensity: 1.3 });
      const facade = new THREE.Mesh(new THREE.BoxGeometry(24, 13.5, 10), brickMat);
      facade.position.set(0, 6.75, -14.5);
      facade.castShadow = true;
      venueGroup.add(facade);
      // Twin stubby brick towers
      for (const tx of [-9.5, 9.5]) {
        const t = new THREE.Mesh(new THREE.BoxGeometry(4.8, 17, 4.8), brickMat);
        t.position.set(tx, 8.5, -10.8);
        venueGroup.add(t);
      }
      // 3 Iconic Sky-Blue Glazed-Tile Domes!
      for (const [dx, dz, dr, dy] of [[0, -16, 4.4, 14.5], [-6.8, -17.5, 3.0, 13.8], [6.8, -17.5, 3.0, 13.8]]) {
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(dr * 0.92, dr * 0.98, 2.6, 16), mats.hospitalWhite);
        drum.position.set(dx, dy, dz);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(dr, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), domeBlue);
        dome.position.set(dx, dy + 1.2, dz);
        const finial = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.8, 8), mats.gold);
        finial.position.set(dx, dy + dr + 1.8, dz);
        venueGroup.add(drum, dome, finial);
      }
      addSignboard('PARQUE CALDERÓN · AZUAY', 'CATEDRAL NUEVA DE CUENCA', 0, 11.2, -9.3, 14, 1.7, 0, aniso);
      plantTrees(venueGroup, [[-12.5, 9.5], [12.5, 9.5], [-19, 1], [19, 1]], ['arupo', 'alder']);
      addInstancedLamps([[-14, -1], [14, -1], [-14, 16], [14, 16]]);
    return true;
  }
    if (v === 'laguna_quilotoa') {
      // LAGUNA DEL QUILOTOA — CRÁTER ESMERALDA
      plazaFloor.material = mats.earthJungle;
      const woodDeck = new THREE.Mesh(new THREE.BoxGeometry(44, 0.35, 28), mats.wood);
      woodDeck.position.set(0, -0.05, 7.5);
      venueGroup.add(woodDeck);
      // Giant emerald turquoise crater lake below!
      const emeraldWater = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.12, metalness: 0.65, envMapIntensity: 1.4 });
      const _wm = new THREE.Mesh(new THREE.CircleGeometry(36, 32), emeraldWater); ctx.setActiveWaterMesh(_wm);
      _wm.rotation.x = -Math.PI / 2;
      _wm.position.set(0, -4.5, -42);
      _wm.userData.replacedByLandmark = true;
      venueGroup.add(_wm);
      // Surrounding volcanic crater rim peaks
      const rimMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.92 });
      for (let i = 0; i < 12; i++) {
        const a = Math.PI + (i / 11) * Math.PI;
        const px = Math.cos(a) * 44;
        const pz = -42 + Math.sin(a) * 34;
        const h = 16 + (i % 4) * 5;
        const peak = new THREE.Mesh(new THREE.ConeGeometry(12, h, 6), rimMat);
        peak.position.set(px, h / 2 - 6, pz);
        venueGroup.add(peak);
      }
      // Wooden viewpoint railing
      for (let x = -20; x <= 20; x += 2.5) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.25, 0.22), mats.wood);
        post.position.set(x, 0.62, -6.4);
        post.userData.replacedByLandmark = true;
        venueGroup.add(post);
      }
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(42, 0.18, 0.22), mats.wood);
      topRail.position.set(0, 1.2, -6.4);
      topRail.userData.replacedByLandmark = true;
      venueGroup.add(topRail);
      addSignboard('COTOPAXI · 3.914 M', 'LAGUNA DEL QUILOTOA', 0, 5.5, -7.2, 13, 1.7, 0, aniso);
    return true;
  }
    if (v === 'casa_del_arbol_banos') {
      // LA CASA DEL ÁRBOL — BAÑOS DE AGUA SANTA
      plazaFloor.material = mats.grassField;
      const bigTree = createSingleTree('alder', 0, 2.1);
      bigTree.position.set(5.5, 0, -9.5);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 3.8), mats.wood);
      cabin.position.set(5.5, 8.8, -9.5);
      const cabinRoof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.0, 4), mats.terracotta);
      cabinRoof.rotation.y = Math.PI / 4;
      cabinRoof.position.set(5.5, 11.4, -9.5);
      // Iconic "Columpio del Fin del Mundo" hanging branch & ropes!
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 7.5, 8), mats.wood);
      branch.rotation.z = Math.PI / 2;
      branch.position.set(1.2, 9.6, -9.5);
      const ropeGeo = new THREE.CylinderGeometry(0.04, 0.04, 6.2, 6);
      const r1 = new THREE.Mesh(ropeGeo, mats.whiteLine); r1.position.set(-1.6, 6.5, -9.5);
      const r2 = new THREE.Mesh(ropeGeo, mats.whiteLine); r2.position.set(-0.6, 6.5, -9.5);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 0.5), mats.wood);
      seat.position.set(-1.1, 3.4, -9.5);
      venueGroup.add(bigTree, cabin, cabinRoof, branch, r1, r2, seat);
      // Majestic volcano in the distance!
      const volc = new THREE.Mesh(new THREE.ConeGeometry(28, 36, 8), mats.stone);
      const volcLift = surroundings.liftFor(-12, -56, 30);
      volc.position.set(-12, 10 + volcLift, -56);
      const vSnow = new THREE.Mesh(new THREE.ConeGeometry(11, 14, 8), mats.snow);
      vSnow.position.set(-12, 22 + volcLift, -56);
      venueGroup.add(volc, vSnow);
      addSignboard('TUNGURAHUA · BAÑOS', 'LA CASA DEL ÁRBOL', -6.5, 5.2, -7.2, 11, 1.5, 0, aniso);
    return true;
  }
    if (v === 'pillaro_diablada') {
      // A1 — LA DIABLADA DE PÍLLARO (NOCHE DE ANTORCHAS Y BANDA DE PUEBLO)
      plazaFloor.material = mats.cobble;
      const stage = new THREE.Mesh(new THREE.BoxGeometry(16, 1.4, 6), mats.wood);
      stage.position.set(0, 0.7, -11.5);
      stage.castShadow = true;
      const backdrop = new THREE.Mesh(new THREE.BoxGeometry(16.5, 7.5, 0.6), new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.75 }));
      backdrop.position.set(0, 4.8, -14.2);
      venueGroup.add(stage, backdrop);
      const giantMask = createDiabloPillaroMask();
      giantMask.scale.setScalar(5.8);
      giantMask.position.set(0, 5.4, -12.6);
      venueGroup.add(giantMask);
      const torchCoords: Array<[number, number]> = [[-15.2, 2.8], [15.2, 2.8], [-15.2, 15.5], [15.2, 15.5]];
      for (const [tx, tz] of torchCoords) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 3.2, 8), mats.stone);
        pillar.position.set(tx, 1.6, tz);
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.4, 0.45, 8), mats.steel);
        bowl.position.set(tx, 3.35, tz);
        const flame = new THREE.Mesh(
          new THREE.ConeGeometry(0.45, 1.1, 8),
          new THREE.MeshBasicMaterial({ color: 0xff8c00 }),
        );
        flame.position.set(tx, 4.05, tz);
        flickeringFlames.push(flame);
        venueGroup.add(pillar, bowl, flame);
      }
      for (const az of [-3.5, 6.5, 15.0]) {
        for (let i = -5; i <= 5; i++) {
          const bulb = new THREE.Mesh(
            new THREE.SphereGeometry(0.22, 8, 8),
            new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xfacc15 : i % 3 === 1 ? 0xef4444 : 0x38bdf8 }),
          );
          bulb.position.set(i * 2.7, 7.2 - Math.abs(i) * 0.25, az);
          venueGroup.add(bulb);
        }
      }
      addSignboard('TUNGURAHUA · PATRIMONIO CULTURAL', 'DIABLADA DE PÍLLARO', 0, 9.2, -13.5, 14, 1.7, 0, aniso);
    return true;
  }
    if (v === 'bajada_coches_quito') {
      // B1.2 — CIRCUITO URBANO EN S Y L POR LAS CALLES COLONIALES DE QUITO (NO CIRCULAR)
      plazaFloor.material = mats.asphalt;

      // Calles adoquinadas oscuras + líneas amarillas discontinuas siguiendo el circuito real en L + S
      const dashMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const streetPts: Array<[number, number]> = [
        [-16.2, 16.5], [16.2, 16.5], [16.5, 7.3], [0.2, 7.3],
        [0.2, -5.0], [-16.2, -5.0], [-16.5, 16.5],
      ];
      for (let seg = 0; seg < streetPts.length - 1; seg++) {
        const [x0, z0] = streetPts[seg];
        const [x1, z1] = streetPts[seg + 1];
        const segLen = Math.hypot(x1 - x0, z1 - z0);
        const steps = Math.max(2, Math.floor(segLen / 2.6));
        const rotY = Math.atan2(x1 - x0, z1 - z0);
        for (let k = 0; k < steps; k++) {
          const t = (k + 0.5) / steps;
          const dash = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 1.3), dashMat);
          dash.position.set(x0 + (x1 - x0) * t, 0.05, z0 + (z1 - z0) * t);
          dash.rotation.y = rotY;
          venueGroup.add(dash);
        }
      }

      // Pasos cebra blancos en las esquinas clave de Quito
      for (const [zx, zz, rotY] of [
        [-8.0, 16.5, Math.PI / 2],
        [16.4, 12.0, 0],
        [8.0, 7.3, Math.PI / 2],
        [0.2, 1.5, 0],
        [-8.0, -5.0, Math.PI / 2],
        [-16.4, 6.0, 0],
      ] as Array<[number, number, number]>) {
        for (let s = -2; s <= 2; s++) {
          const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 2.0), mats.whiteLine);
          stripe.position.set(zx + (rotY === 0 ? s * 0.85 : 0), 0.055, zz + (rotY !== 0 ? s * 0.85 : 0));
          stripe.rotation.y = rotY;
          venueGroup.add(stripe);
        }
      }

      // Helper para construir casas coloniales quiteñas con balcones, zócalos, tejas y ventanas cálidas
      const addQuitoHouse = (hx: number, hz: number, w: number, h: number, d: number, wallHex: number, rotY = 0) => {
        const hg = new THREE.Group();
        hg.position.set(hx, 0, hz);
        hg.rotation.y = rotY;
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(w, h, d),
          new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.86 }),
        );
        body.position.y = h / 2;
        body.castShadow = true;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.76, 1.9, 4), mats.terracotta);
        roof.rotation.y = Math.PI / 4;
        roof.position.y = h + 0.95;
        const balcony = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.5, 0.48), mats.wood);
        balcony.position.set(0, h * 0.62, d / 2 + 0.22);
        const door = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.0, 0.14), mats.wood);
        door.position.set(0, 1.0, d / 2 + 0.05);
        hg.add(body, roof, balcony, door);
        for (const wx of [-w * 0.25, w * 0.25]) {
          const win = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.1, 0.14), mats.warmWindowGlow);
          win.position.set(wx, h * 0.72, d / 2 + 0.06);
          hg.add(win);
        }
        venueGroup.add(hg);
      };

      // BLOQUE COLONIAL A (Oeste: x -12.5..-2.6, z 3.8..12.2) — Acera + 2 casas coloniales + campanario
      const curbA = new THREE.Mesh(new THREE.BoxGeometry(9.9, 0.3, 8.4), mats.stone);
      curbA.position.set(-7.55, 0.15, 8.0);
      venueGroup.add(curbA);
      addQuitoHouse(-9.8, 6.2, 4.2, 5.4, 3.8, 0xfef3c7, 0);
      addQuitoHouse(-5.2, 9.8, 4.4, 5.8, 3.8, 0xfecdd3, Math.PI);
      const bellTower = new THREE.Mesh(new THREE.BoxGeometry(2.4, 8.8, 2.4), mats.hospitalWhite);
      bellTower.position.set(-5.2, 4.4, 6.0);
      const bellDome = new THREE.Mesh(new THREE.SphereGeometry(1.35, 12, 10), mats.terracotta);
      bellDome.position.set(-5.2, 9.0, 6.0);
      venueGroup.add(bellTower, bellDome);

      // BLOQUE COLONIAL B (Noreste: x 2.8..12.4, z -1.6..4.6) — Acera + 2 casas con balcones hacia la chicane
      const curbB = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.3, 6.2), mats.stone);
      curbB.position.set(7.6, 0.15, 1.5);
      venueGroup.add(curbB);
      addQuitoHouse(5.2, 1.5, 4.2, 5.6, 4.8, 0xe0f2fe, 0);
      addQuitoHouse(10.0, 1.5, 4.2, 6.2, 4.8, 0xfde68a, 0);

      // BLOQUE COLONIAL C (Sureste: x 4.2..12.4, z 10.0..13.0) — Cafetería y taller de coches de madera
      const curbC = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.3, 3.0), mats.stone);
      curbC.position.set(8.3, 0.15, 11.5);
      venueGroup.add(curbC);
      addQuitoHouse(6.4, 11.5, 3.6, 4.6, 2.4, 0xfed7aa, Math.PI);
      addQuitoHouse(10.4, 11.5, 3.6, 5.0, 2.4, 0xfef3c7, Math.PI);

      // FACHADAS DE LA CIUDAD EN LOS 4 BORDES EXTERIORES (verdadera ciudad colonial)
      const facadeColors = [0xfef3c7, 0xfde68a, 0xe0f2fe, 0xfecdd3, 0xf5f5f4, 0xfed7aa];
      for (let i = -3; i <= 3; i++) {
        addQuitoHouse(i * 6.4, -11.2, 5.6, 6.4 + (Math.abs(i) % 2) * 1.5, 5.0, facadeColors[(i + 6) % facadeColors.length], 0);
        addQuitoHouse(i * 6.4, 24.8, 5.6, 5.8 + (Math.abs(i) % 2) * 1.2, 5.0, facadeColors[(i + 8) % facadeColors.length], Math.PI);
      }
      for (let j = -1; j <= 2; j++) {
        addQuitoHouse(-25.0, 1.5 + j * 5.6, 5.2, 6.4, 5.0, facadeColors[(j + 4) % facadeColors.length], Math.PI / 2);
        addQuitoHouse(25.0, 1.5 + j * 5.6, 5.2, 6.4, 5.0, facadeColors[(j + 5) % facadeColors.length], -Math.PI / 2);
      }

      // Gran Arco de Meta «FIESTAS DE QUITO» sobre la avenida sur en x = -8.0, z = 16.5
      for (const pz of [13.5, 19.5]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 6.2, 10), mats.red);
        p.position.set(-8.0, 3.1, pz);
        venueGroup.add(p);
      }
      addSignboard('FIESTAS DE QUITO · CIRCUITO URBANO', 'COCHES DE MADERA', -8.0, 6.4, 16.5, 6.6, 1.25, Math.PI / 2, aniso);
      addInstancedLamps([[-12.8, 3.6], [-2.4, 12.4], [2.6, 4.8], [12.6, -1.8], [12.6, 13.2], [-19.5, -5.0], [19.5, 19.0]]);
    return true;
  }
  return false;
}
