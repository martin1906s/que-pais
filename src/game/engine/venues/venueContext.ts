import type * as THREE from 'three';
import type { AnimalRig } from '../fauna';
import type { PhotoTexturePair } from '../photoTextures';
import type { createSurroundings } from '../surroundings';

export interface VenueBuildContext {
  aniso: number;
  decorOnly: boolean;
  venueGroup: THREE.Group;
  plazaFloor: THREE.Mesh<THREE.PlaneGeometry, THREE.Material>;
  mats: Record<string, THREE.MeshStandardMaterial>;
  roofPhotoBase: PhotoTexturePair;
  carondeletStucco: { map: THREE.Texture; bumpMap: THREE.Texture };
  earthTex: { map: THREE.Texture; bumpMap: THREE.Texture };
  asphalt: { map: THREE.Texture; bumpMap: THREE.Texture };
  waterBump: THREE.Texture;
  surroundings: ReturnType<typeof createSurroundings>;
  sirenLights: THREE.Mesh[];
  flickeringFlames: THREE.Mesh[];
  ambientAnimals: Array<(elapsed: number) => void>;
  activeSignTextures: THREE.CanvasTexture[];
  stadiumCrowdBase: Array<{ x: number; y: number; z: number; phase: number }>;
  setActiveWaterMesh: (mesh: THREE.Mesh | null) => void;
  setStadiumCrowd: (bodies: THREE.InstancedMesh | null, heads: THREE.InstancedMesh | null) => void;
  setStadiumScoreMesh: (mesh: THREE.Mesh | null) => void;
  addAmbient: (rig: AnimalRig, x: number, y: number, z: number, rotY: number) => void;
  addSignboard: (
    top: string,
    bottom: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rotY?: number,
    aniso?: number,
  ) => void;
  addFlagPole: (x: number, y: number, z: number, height?: number) => void;
  addInstancedLamps: (coords: Array<[number, number]>) => void;
  addAndeanBackdrop: (colorHex?: number, panecillo?: boolean) => void;
  addWindowBay: (x: number, y: number, z: number, warmLit?: boolean) => void;
  addPoliceCar: (x: number, z: number, rotY: number) => void;
  addCentralMonolith: (colorMat: THREE.Material, crownHex?: number) => void;
  addFlamePile: (x: number, z: number) => void;
}
