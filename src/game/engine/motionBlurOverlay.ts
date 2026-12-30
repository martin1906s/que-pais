import * as THREE from 'three';

const BLUR_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  // Already in clip space so the quad always covers the screen
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const BLUR_FRAG = /* glsl */ `
uniform float uLinearBlur;
uniform float uTurnBlur;
uniform float uBoost;
uniform float uTime;
uniform vec3 uTint;
varying vec2 vUv;

void main() {
  vec2 centered = vUv * 2.0 - 1.0;
  float r = length(centered);
  float edge = smoothstep(0.32, 1.18, r);

  // Radial high-velocity speed streaks
  float angle = atan(centered.y, centered.x);
  float streak = pow(abs(sin(angle * 22.0 + uTime * 3.5)), 5.0) * 0.55 +
                 pow(abs(cos(angle * 13.0 - uTime * 5.2)), 4.0) * 0.45;
  float radialAlpha = edge * uLinearBlur * (0.28 + streak * 0.42 + uBoost * 0.25);

  // Subtle horizontal smear vignette during fast camera/steering turns
  float horizEdge = smoothstep(0.28, 1.05, abs(centered.x));
  float turnAlpha = horizEdge * uTurnBlur * 0.28;

  // Soft kinetic vignette framing at extreme speed
  float vignette = smoothstep(0.65, 1.35, r) * (uLinearBlur * 0.22 + uTurnBlur * 0.14);

  float alpha = clamp(radialAlpha + turnAlpha + vignette, 0.0, 0.58);
  if (alpha < 0.008) discard;

  vec3 boostTint = mix(uTint, vec3(0.72, 0.88, 1.0), uBoost * 0.65);
  gl_FragColor = vec4(boostTint, alpha);
}
`;

/**
 * Lightweight camera-attached kinetic radial & turn motion blur overlay.
 * Zero extra render passes, hides completely when stationary or reducedComfort is enabled.
 */
export class MotionBlurOverlay {
  readonly mesh: THREE.Mesh;
  private readonly geometry: THREE.PlaneGeometry;
  private readonly material: THREE.ShaderMaterial;
  private linearBlur = 0;
  private turnBlur = 0;
  private boostBlend = 0;
  private elapsed = 0;

  constructor() {
    this.geometry = new THREE.PlaneGeometry(2, 2);
    this.material = new THREE.ShaderMaterial({
      vertexShader: BLUR_VERT,
      fragmentShader: BLUR_FRAG,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uLinearBlur: { value: 0 },
        uTurnBlur: { value: 0 },
        uBoost: { value: 0 },
        uTime: { value: 0 },
        uTint: { value: new THREE.Color(0xdbeafe) },
      },
    });
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.name = 'MotionBlurOverlay';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 999;
    this.mesh.visible = false;
  }

  public update(
    dt: number,
    speedMps: number,
    yawDeltaRad: number,
    boosting: boolean,
    enabled: boolean,
    reducedComfort: boolean,
  ): void {
    const safeDt = dt > 0 ? Math.min(0.1, dt) : 0;
    this.elapsed += safeDt;

    if (!enabled || reducedComfort) {
      this.linearBlur = 0;
      this.turnBlur = 0;
      this.boostBlend = 0;
      this.mesh.visible = false;
      return;
    }

    const speed = Math.max(0, speedMps);
    const targetLinear = Math.max(0, Math.min(1, (speed - 11) / 24));
    const yawRate = safeDt > 0 ? Math.abs(yawDeltaRad) / safeDt : 0;
    const targetTurn = Math.max(0, Math.min(1, (yawRate - 1.4) / 4.2));
    const targetBoost = boosting && speed > 8 ? 1 : 0;

    const alpha = 1 - Math.exp(-safeDt * 8.5);
    this.linearBlur += (targetLinear - this.linearBlur) * alpha;
    this.turnBlur += (targetTurn - this.turnBlur) * alpha;
    this.boostBlend += (targetBoost - this.boostBlend) * alpha;

    const active = this.linearBlur > 0.02 || this.turnBlur > 0.02;
    this.mesh.visible = active;
    if (!active) return;

    this.material.uniforms.uLinearBlur.value = this.linearBlur;
    this.material.uniforms.uTurnBlur.value = this.turnBlur;
    this.material.uniforms.uBoost.value = this.boostBlend;
    this.material.uniforms.uTime.value = this.elapsed;
  }

  public getIntensity(): number {
    return Math.max(this.linearBlur, this.turnBlur);
  }

  public dispose(): void {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
