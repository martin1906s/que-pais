import * as THREE from 'three';
import type { AnimatedCharacterRig } from './characters';
import { JOINT_DEFS, type JointName } from './characterMesh';

export type RideKind = 'bike' | 'kart';

export interface RideState {
  crank: number;
  steer: number;
  speed: number;
  travel: number;
  elapsed: number;
  standing: boolean;
}

interface Limb {
  root: THREE.Vector3;
  upper: THREE.Vector3;
  lower: THREE.Vector3;
}

interface Limbs {
  source: unknown;
  hip: THREE.Vector3;
  armL: Limb;
  armR: Limb;
  legL: Limb;
  legR: Limb;
}

const RIDER_SCALE = 1.05;
const CRANK_Y = 0.4;
const CRANK_Z = -0.05;
const CRANK_RADIUS = 0.16;
const X = new THREE.Vector3(1, 0, 0);

const _seat = new THREE.Vector3();
const _target = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _e1 = new THREE.Vector3();
const _e2 = new THREE.Vector3();
const _e3 = new THREE.Vector3();
const _f1 = new THREE.Vector3();
const _f2 = new THREE.Vector3();
const _f3 = new THREE.Vector3();
const _mFrom = new THREE.Matrix4();
const _mTo = new THREE.Matrix4();
const _bodyInv = new THREE.Quaternion();
const _q = new THREE.Quaternion();
const _qFlat = new THREE.Quaternion();

function measure(rig: AnimatedCharacterRig): Limbs {
  const source = rig.root.userData.skeletonSync as { rest?: Record<string, THREE.Vector3> } | undefined;
  const cached = rig.root.userData.rideLimbs as Limbs | undefined;
  if (cached && cached.source === source) return cached;
  const rest = source?.rest;
  const joint = (name: JointName): THREE.Vector3 => {
    const def = JOINT_DEFS.find((d) => d[0] === name)!;
    return new THREE.Vector3(def[2], def[3], def[4]);
  };
  const limb = (bones: [string, string, string], joints: [JointName, JointName, JointName]): Limb => {
    const [a, b, c] = rest && bones.every((n) => rest[n]) ? bones.map((n) => rest[n]) : joints.map(joint);
    return { root: a.clone(), upper: b.clone().sub(a), lower: c.clone().sub(b) };
  };
  const legL = limb(['thighL', 'shinL', 'footL'], ['hipL', 'kneeL', 'ankleL']);
  const legR = limb(['thighR', 'shinR', 'footR'], ['hipR', 'kneeR', 'ankleR']);
  const limbs: Limbs = {
    source,
    hip: legL.root.clone().add(legR.root).multiplyScalar(0.5),
    armL: limb(['upperarmL', 'forearmL', 'handL'], ['shoulderL', 'elbowL', 'wristL']),
    armR: limb(['upperarmR', 'forearmR', 'handR'], ['shoulderR', 'elbowR', 'wristR']),
    legL,
    legR,
  };
  rig.root.userData.rideLimbs = limbs;
  return limbs;
}

function solve(pivot: THREE.Object3D, limb: Limb, body: THREE.Object3D, bendSign: 1 | -1): number {
  _target.sub(body.position).applyQuaternion(_bodyInv).sub(limb.root);
  const a = limb.upper.length();
  const c = limb.lower.length();
  const d = THREE.MathUtils.clamp(_target.length(), Math.abs(a - c) + 0.01, a + c - 0.002);
  const bend = Math.acos(THREE.MathUtils.clamp((d * d - a * a - c * c) / (2 * a * c), -1, 1));
  _e1.copy(limb.lower).applyAxisAngle(X, bendSign * bend).add(limb.upper).normalize();
  _e2.set(0, 0, bendSign).addScaledVector(_e1, -_e1.z * bendSign).normalize();
  _e3.crossVectors(_e1, _e2);
  _f1.copy(_target).normalize();
  _f2.copy(_pole).applyQuaternion(_bodyInv);
  _f2.addScaledVector(_f1, -_f2.dot(_f1)).normalize();
  _f3.crossVectors(_f1, _f2);
  _mFrom.makeBasis(_e1, _e2, _e3).transpose();
  _mTo.makeBasis(_f1, _f2, _f3).multiply(_mFrom);
  pivot.quaternion.setFromRotationMatrix(_mTo);
  return bend;
}

export function poseRiderRig(rig: AnimatedCharacterRig, kind: RideKind, vehicle: THREE.Object3D, s: RideState): void {
  const limbs = measure(rig);
  const J = rig.joints;
  const body = rig.bodyPivot;
  rig.root.userData.riding = true;
  rig.root.scale.setScalar(RIDER_SCALE);
  rig.root.position.copy(vehicle.position);
  rig.root.quaternion.copy(vehicle.quaternion);

  const speed = Math.min(1, s.speed / 24);
  const bump = Math.sin(s.travel * 5.3) * Math.sin(s.travel * 1.9) * 0.018 * speed;
  const bike = kind === 'bike';
  let lean: number;
  if (bike) {
    lean = s.standing ? 0.62 : 0.42 + 0.34 * speed;
    const sway = s.standing ? Math.sin(s.crank) * 0.035 : 0;
    _seat.set(sway, (s.standing ? 1.16 + Math.abs(Math.cos(s.crank)) * 0.03 : 1.04) + bump, s.standing ? -0.1 : -0.26);
  } else {
    lean = -0.1 + 0.16 * speed;
    _seat.set(0, 0.52 + bump, -0.24);
  }

  body.rotation.set(lean, 0, s.steer * (bike ? -0.06 : -0.2));
  _bodyInv.copy(body.quaternion).invert();
  body.position.copy(limbs.hip).applyQuaternion(body.quaternion).multiplyScalar(-1).addScaledVector(_seat, 1 / RIDER_SCALE);

  J.pelvis.position.y = 0.95;
  J.pelvis.rotation.set(0, 0, 0);
  J.spineLower.rotation.set(0, 0, 0);
  J.spineMid.rotation.set(0, 0, 0);
  J.chest.rotation.set(0, 0, 0);
  J.clavicleL.rotation.set(0, 0, 0);
  J.clavicleR.rotation.set(0, 0, 0);
  J.neck.rotation.set(-lean * 0.3, s.steer * -0.15, 0);
  rig.headGroup.rotation.set(-lean * 0.45 + bump * 1.5, s.steer * 0.45, 0);

  for (const side of [-1, 1] as const) {
    const left = side < 0;
    const leg = left ? rig.leftLeg : rig.rightLeg;
    const arm = left ? rig.leftArm : rig.rightArm;
    const knee = left ? J.kneeL : J.kneeR;
    const elbow = left ? J.elbowL : J.elbowR;

    if (bike) {
      const angle = s.crank + (left ? 0 : Math.PI);
      _target.set(side * 0.13, CRANK_Y + Math.cos(angle) * CRANK_RADIUS + 0.09, CRANK_Z + Math.sin(angle) * CRANK_RADIUS - 0.05);
    } else {
      _target.set(side * 0.17, 0.47, 0.4);
    }
    _target.divideScalar(RIDER_SCALE);
    _pole.set(side * (bike ? 0.08 : 0.25), bike ? 0.2 : 1, 1);
    const kneeAngle = solve(leg, limbs[left ? 'legL' : 'legR'], body, 1);
    knee.rotation.set(kneeAngle, 0, 0);
    _qFlat.setFromAxisAngle(X, -lean + (bike ? 0 : -0.35));
    leg.userData.rideBend = kneeAngle;
    (leg.userData.rideFoot ??= new THREE.Quaternion()).copy(_qFlat);
    _q.copy(leg.quaternion).multiply(knee.quaternion).invert().multiply(_qFlat);
    (left ? J.ankleL : J.ankleR).quaternion.copy(_q);

    if (bike) _target.set(side * 0.23, 1.11, 0.43);
    else _target.set(side * 0.15, 0.8 + side * s.steer * 0.08, 0.08);
    _target.y += bump * 0.5;
    _target.divideScalar(RIDER_SCALE);
    _pole.set(side * 0.7, -0.7, -0.3);
    const elbowAngle = solve(arm, limbs[left ? 'armL' : 'armR'], body, -1);
    elbow.rotation.set(-elbowAngle, 0, 0);
    arm.userData.rideBend = elbowAngle;

    const curl = -side;
    J[left ? 'fingersL' : 'fingersR'].rotation.z = curl * 0.9;
    J[left ? 'fingerTipsL' : 'fingerTipsR'].rotation.z = curl * 1.1;
  }
}

export function releaseRiderRig(rig: AnimatedCharacterRig): void {
  if (!rig.root.userData.riding) return;
  rig.root.userData.riding = false;
  rig.root.rotation.set(0, rig.root.rotation.y, 0);
  rig.bodyPivot.position.set(0, 0, 0);
  rig.bodyPivot.rotation.set(0, 0, 0);
  for (const limb of [rig.leftArm, rig.rightArm, rig.leftLeg, rig.rightLeg]) {
    limb.userData.rideBend = undefined;
    limb.userData.rideFoot = undefined;
    limb.rotation.set(0, 0, 0);
  }
  rig.joints.neck.rotation.set(0, 0, 0);
  rig.headGroup.rotation.set(0, 0, 0);
}
