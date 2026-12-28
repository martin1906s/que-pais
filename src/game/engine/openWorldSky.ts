import * as THREE from 'three';

const SKY_RADIUS = 1220;

const VERT = /* glsl */ `
varying vec3 vWorldDir;
void main() {
  vWorldDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAG = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunStrength;
varying vec3 vWorldDir;

void main() {
  vec3 dir = normalize(vWorldDir);
  float h = clamp(dir.y, 0.0, 1.0);
  vec3 col = mix(uHorizon, uZenith, pow(h, 0.52));

  float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
  // Warm atmospheric halo + crisp solar/lunar disc
  col += uSunColor * (pow(sunDot, 12.0) * 0.32 + pow(sunDot, 220.0) * 1.15) * uSunStrength;

  gl_FragColor = vec4(col, 1.0);
}
`;

const ZENITH_DAY = new THREE.Color(0x1f64b5);
const ZENITH_DUSK = new THREE.Color(0x2a2f66);
const ZENITH_NIGHT = new THREE.Color(0x040917);
const SUN_DAY = new THREE.Color(0xfff4c2);
const SUN_DUSK = new THREE.Color(0xff7e3f);
const MOON_COL = new THREE.Color(0xcbd5e1);

/**
 * Lightweight procedural Sky Dome with gradient atmosphere, sun/moon disc,
 * and twinkling night stars (zero extra scene lights, minimal GPU cost).
 */
export class OpenWorldSky {
  readonly group = new THREE.Group();
  private domeMat: THREE.ShaderMaterial;
  private domeGeo: THREE.SphereGeometry;
  private starsMat: THREE.PointsMaterial;
  private starsGeo: THREE.BufferGeometry;
  private stars: THREE.Points;
  private clouds: THREE.InstancedMesh;
  private cloudMat: THREE.MeshBasicMaterial;
  private cloudGeo: THREE.SphereGeometry;
  private cloudBase: Array<{ angle: number; radius: number; y: number; sx: number; sy: number; sz: number }> = [];
  private cloudDummy = new THREE.Object3D();

  private zenithScratch = new THREE.Color();
  private sunScratch = new THREE.Color();

  constructor() {
    this.group.name = 'OpenWorldSky';
    this.domeGeo = new THREE.SphereGeometry(SKY_RADIUS, 20, 14);
    this.domeMat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenith: { value: new THREE.Color(0x1f64b5) },
        uHorizon: { value: new THREE.Color(0xbcd9f2) },
        uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.4).normalize() },
        uSunColor: { value: new THREE.Color(0xfff4c2) },
        uSunStrength: { value: 1.0 },
      },
    });
    const dome = new THREE.Mesh(this.domeGeo, this.domeMat);
    dome.renderOrder = -10;
    dome.frustumCulled = false;

    // 220 lightweight night stars on the upper hemisphere
    const count = 220;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = ((i * 2.399963) % (Math.PI * 2));
      const y = 0.14 + ((i * 0.6180339) % 0.84);
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      pos[i * 3] = Math.cos(theta) * r * (SKY_RADIUS * 0.94);
      pos[i * 3 + 1] = y * (SKY_RADIUS * 0.94);
      pos[i * 3 + 2] = Math.sin(theta) * r * (SKY_RADIUS * 0.94);
    }
    this.starsGeo = new THREE.BufferGeometry();
    this.starsGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.starsMat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: 6,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    this.stars = new THREE.Points(this.starsGeo, this.starsMat);
    this.stars.frustumCulled = false;
    this.stars.visible = false;

    // 18 soft Andean cloud puffs floating around the horizon (single InstancedMesh)
    this.cloudGeo = new THREE.SphereGeometry(28, 8, 6);
    this.cloudMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      fog: false,
    });
    const cloudCount = 18;
    this.clouds = new THREE.InstancedMesh(this.cloudGeo, this.cloudMat, cloudCount);
    this.clouds.frustumCulled = false;
    for (let i = 0; i < cloudCount; i++) {
      const angle = (i / cloudCount) * Math.PI * 2 + (i % 3) * 0.2;
      const radius = 560 + (i % 4) * 110;
      const y = 165 + (i % 5) * 28;
      this.cloudBase.push({
        angle,
        radius,
        y,
        sx: 2.2 + (i % 3) * 0.8,
        sy: 0.45 + (i % 2) * 0.18,
        sz: 1.4 + (i % 4) * 0.35,
      });
    }

    this.group.add(dome, this.stars, this.clouds);
  }

  update(playerX: number, playerZ: number, hour: number, nightFactor: number, horizonColor: THREE.Color, raining: boolean): void {
    this.group.position.set(playerX, 0, playerZ);

    const sunAngle = ((hour - 6) / 12) * Math.PI;
    const sunSin = Math.sin(sunAngle);
    const sunCos = Math.cos(sunAngle);
    const twilight = Math.exp(-Math.pow(sunSin / 0.28, 2));

    this.zenithScratch.copy(ZENITH_DAY).lerp(ZENITH_NIGHT, nightFactor).lerp(ZENITH_DUSK, twilight * 0.55);
    if (raining) this.zenithScratch.lerp(horizonColor, 0.45);
    (this.domeMat.uniforms.uZenith.value as THREE.Color).copy(this.zenithScratch);
    (this.domeMat.uniforms.uHorizon.value as THREE.Color).copy(horizonColor);

    const sunDir = this.domeMat.uniforms.uSunDir.value as THREE.Vector3;
    if (nightFactor < 0.65) {
      sunDir.set(sunCos * 0.85, Math.max(0.06, sunSin), 0.35).normalize();
      this.sunScratch.copy(SUN_DAY).lerp(SUN_DUSK, twilight);
      this.domeMat.uniforms.uSunStrength.value = raining ? 0.25 : 1.0;
    } else {
      // Moon rises opposite to sun
      sunDir.set(-sunCos * 0.8, Math.max(0.18, -sunSin * 0.85), -0.35).normalize();
      this.sunScratch.copy(MOON_COL);
      this.domeMat.uniforms.uSunStrength.value = raining ? 0.15 : 0.65;
    }
    (this.domeMat.uniforms.uSunColor.value as THREE.Color).copy(this.sunScratch);

    const starAlpha = raining ? 0 : Math.max(0, (nightFactor - 0.35) / 0.65) * 0.85;
    this.stars.visible = starAlpha > 0.02;
    this.starsMat.opacity = starAlpha;

    // Slowly drift Andean clouds and tint them with sunset/night atmosphere
    this.cloudMat.color.copy(horizonColor).lerp(SUN_DAY, (1 - nightFactor) * 0.45);
    this.cloudMat.opacity = raining ? 0.58 : 0.38 * (1 - nightFactor * 0.65);
    const drift = hour * 0.25;
    for (let i = 0; i < this.cloudBase.length; i++) {
      const c = this.cloudBase[i];
      const a = c.angle + drift * (0.6 + (i % 3) * 0.15);
      this.cloudDummy.position.set(Math.cos(a) * c.radius, c.y, Math.sin(a) * c.radius);
      this.cloudDummy.scale.set(c.sx, c.sy, c.sz);
      this.cloudDummy.updateMatrix();
      this.clouds.setMatrixAt(i, this.cloudDummy.matrix);
    }
    this.clouds.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.domeGeo.dispose();
    this.domeMat.dispose();
    this.starsGeo.dispose();
    this.starsMat.dispose();
    this.cloudGeo.dispose();
    this.cloudMat.dispose();
    this.group.removeFromParent();
  }
}
