import * as THREE from 'three';
import { ERAS } from '../eras';
import type { CharacterLook } from '../types';
import { animateCharacterRig, buildAnimatedCharacter, type AnimatedCharacterRig } from './characters';
import { WORLD_ROADS, WORLD_VENUES, type WorldRegion, type WorldVenue } from './openWorldLayout';
import { streetVoiceEngine } from '../voiceEngine';
import type { VoiceCategory } from '../voiceCatalog';

export interface PeopleDeps {
  shadowTex: THREE.CanvasTexture;
  walkable: (x: number, z: number, fromY: number) => number | null;
  onReward: (platica: number, title: string) => void;
  onChaos?: (heat: number, reason: string) => void;
  lowPower: boolean;
}

type State = 'walk' | 'idle' | 'chat' | 'greet' | 'approach' | 'wait' | 'talk' | 'dodge' | 'flee' | 'cheer';
type Role = 'vecino' | 'seller' | 'guide' | 'lost' | 'photo';

interface Ped {
  rig: AnimatedCharacterRig;
  look: number;
  active: boolean;
  state: State;
  role: Role;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  tx: number;
  tz: number;
  road: number;
  vertex: number;
  dir: number;
  side: number;
  venue: WorldVenue | null;
  pace: number;
  timer: number;
  walkPhase: number;
  greetCooldown: number;
  vx: number;
  vz: number;
  partner: Ped | null;
  lead: boolean;
  served: boolean;
}

interface Bubble {
  sprite: THREE.Sprite;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  owner: Ped | null;
  ttl: number;
  priority: number;
}

const SCALE = 0.99;
const SPAWN_RANGE = 58;
const SPAWN_HIDDEN = 30;
const DESPAWN_RANGE = 90;
const ANIM_RANGE = 35;
const TALK_RANGE = 3;
const FAST_SPEED = 10.5;
const ROAD_SIDE = 3.1;
const BUBBLES = 5;

const look = (coatColor: number, pantsColor: number, extra: Partial<CharacterLook> = {}): CharacterLook => ({
  skinColor: 0xd9a17b,
  coatColor,
  pantsColor,
  accentColor: 0xf4c430,
  hatStyle: 'none',
  hatColor: 0x292524,
  propType: 'none',
  ...extra,
});

const LOOKS: CharacterLook[] = [
  look(0x9f1239, 0x1c1917, { hatStyle: 'andino', outfitStyle: 'poncho' }),
  look(0x1e3a8a, 0x292524, { skinColor: 0xc98b63, hatStyle: 'andino', hatColor: 0x3f2a1d, outfitStyle: 'poncho', accentColor: 0xdc2626 }),
  look(0xfefce8, 0x7e22ce, { skinColor: 0xc98b63, hatStyle: 'panama', hatColor: 0x3f3f46, outfitStyle: 'pollera', hairStyle: 'braids' }),
  look(0x334155, 0x0f172a, { skinColor: 0xe0b28e, hasScarf: true }),
  look(0x166534, 0x1e293b, { hatStyle: 'beanie', hatColor: 0x7c2d12 }),
  look(0xf8fafc, 0x57534e, { skinColor: 0xc98b63, hatStyle: 'panama', hatColor: 0xf7ecd2, outfitStyle: 'guayabera' }),
  look(0xfde68a, 0x0f766e, { skinColor: 0xb97a50, outfitStyle: 'guayabera', hairStyle: 'curly' }),
  look(0x22d3ee, 0xf1f5f9, { skinColor: 0xc98b63, hairStyle: 'long', hairColor: 0x1c1210 }),
  look(0xfb7185, 0x1e40af, { skinColor: 0x9a6038, hatStyle: 'cap', hatColor: 0xfacc15 }),
  look(0xb45309, 0x3f2a1d, { skinColor: 0xb97a50, outfitStyle: 'tunic', hatStyle: 'feather_band', hatColor: 0xb91c1c }),
  look(0x4d7c0f, 0x44403c, { skinColor: 0xb97a50, hatStyle: 'cap', hatColor: 0x3f6212 }),
  look(0x0ea5e9, 0x78716c, { skinColor: 0xb97a50, outfitStyle: 'tunic', hairStyle: 'long', hairColor: 0x120c0a }),
  look(0xf97316, 0xd6d3d1, { skinColor: 0xf0c7a4, hatStyle: 'cap', hatColor: 0x0369a1 }),
  look(0x14b8a6, 0xa8a29e, { skinColor: 0xf0c7a4, hatStyle: 'panama', hatColor: 0xf7ecd2, hairStyle: 'long', hairColor: 0xb45309 }),
  // 14: Repartidor urbano con chaleco reflectivo
  look(0x84cc16, 0x1e293b, { skinColor: 0xc98b63, hatStyle: 'cap', hatColor: 0x1e293b, accentColor: 0xfef08a }),
  // 15: Músico callejero con guitarra
  look(0x7c2d12, 0x1c1917, { skinColor: 0xd9a17b, hatStyle: 'andino', hatColor: 0x292524, outfitStyle: 'poncho', propType: 'guitar' }),
  // 16: Turista fotógrafo con cámara
  look(0x0284c7, 0xd6d3d1, { skinColor: 0xf0c7a4, hatStyle: 'panama', hatColor: 0xf7ecd2, propType: 'camera' }),
  // 17: Agente municipal / tránsito con chaleco neón
  look(0x22c55e, 0x0f172a, { skinColor: 0xc98b63, hatStyle: 'police_cap', hatColor: 0x0f172a, accentColor: 0xfacc15 }),
];

const REGION_LOOKS: Record<WorldRegion, number[]> = {
  sierra: [0, 1, 2, 3, 4, 14, 15, 17],
  costa: [5, 6, 7, 8, 14, 16, 17],
  amazonia: [9, 10, 11, 15, 16],
  galapagos: [12, 13, 7, 5, 16],
};

const HELLOS: Record<WorldRegion, string[]> = {
  sierra: ['¡Buenas, veci!', '¡Qué fue, mijín!', 'Achachay, qué frío, ¿no?', '¡Chévere verle por acá!', 'Siga nomás, con confianza.', '¡Ele, qué gusto!'],
  costa: ['¡Habla, pana!', '¡Qué más, ñaño!', '¡Qué calor, de ley!', '¡Todo bien, mi llave!', '¡Simón, aquí camellando!', '¡Chuta, qué pinta!'],
  amazonia: ['¡Alli puncha, amigo!', '¡Bienvenido a la selva!', 'Ya mismo llueve, verá.', '¿Ya probó la guayusa?', '¡Qué gusto, compañero!'],
  galapagos: ['¡Hello! Digo... ¡hola!', '¡Vi una tortuga enorme!', 'No pise las iguanas, porfa.', '¡Este mar es de otro mundo!', '¡Bienvenido a las islas!'],
};

const CHATS: string[] = [
  '¿Supo lo que dijeron en las noticias?',
  '¡No me diga, veci!',
  'Todo está carísimo, ve.',
  'El domingo hay fanesca donde mi mami.',
  '¡La Tri juega el jueves!',
  'Dizque van a arreglar la calle... dizque.',
  'Así mismo es, pues.',
  '¡Qué bestia!',
  'Yo le dije, pero no me oyó.',
  '¡Ja, ja! Elé.',
];

const BUMPS: Record<WorldRegion, string[]> = {
  sierra: ['¡Ayayay! Más despacito, veci.', '¡Oiga, fíjese!', '¡Chuta, casi me bota!'],
  costa: ['¡Oe, suave, pana!', '¡Mosca, ñaño!', '¡Habla serio, pues!'],
  amazonia: ['¡Cuidado, compañero!', '¡Despacito nomás!'],
  galapagos: ['¡Ey, sorry, sorry!', '¡Ojo con las iguanas!'],
};

const SCARES: string[] = ['¡Cuidado, mijo!', '¡Jesús, María y José!', '¡Baje la velocidad!', '¡Casi me lleva, ve!', '¡Verá, loco!'];

const PROVOKES: Record<WorldRegion, string[]> = {
  sierra: ['¡Oiga, qué le pasa! No haga relajo.', '¡Ya va a ver, le llamo al chapa!', '¡Qué malcriado, ve!'],
  costa: ['¡Habla serio, loco! ¿Buscas pito?', '¡Oe, respeta pues, pana!', '¡Ahorita llamo a la poli!'],
  amazonia: ['¡Tranquilo, compañero, no busque lío!', '¡Respeta el territorio, amigo!'],
  galapagos: ['¡Oiga, comporte, estamos en reserva!', '¡Voy a avisar al guardaparque!'],
};

const PRAISES: string[] = ['¡Esooo, qué buena onda!', '¡Qué crack, pana!', '¡Viva el Ecuador, carajo!', '¡De una, veci!'];

const OPENERS: Record<Role, string[]> = {
  vecino: ['¡Oye, ve! Ven un ratito.', '¡Psst! ¿Ya te contaron?'],
  seller: ['¡Espumiiillaaa! ¿Una, mijo?', '¡Empanadas de viento, calientitas!'],
  guide: ['¡Oye, ve! Te cuento un dato curioso.', '¿Sabes dónde estás parado?'],
  lost: ['Disculpe, ¿me ayuda con una dirección?', '¡Oiga! Creo que me perdí.'],
  photo: ['¿Me regala una foto, porfa?', '¡Venga, una fotito para el recuerdo!'],
};

const NAMES = ['Doña Rosita', 'Don Segundo', 'la veci Carmita', 'el pana Jairo', 'Mishell', 'Don Lucho', 'la seño Narcisa', 'el ñaño Kevin'];
const ROLES: Role[] = ['vecino', 'vecino', 'seller', 'guide', 'lost', 'photo'];
const PROMPTS: Record<Role, string> = { vecino: 'Conversar', seller: 'Comprar a', guide: 'Escuchar a', lost: 'Ayudar a', photo: 'Foto con' };

const SEGMENTS: [number, number][] = WORLD_ROADS.flatMap((road, r) => road.slice(1).map((_, i): [number, number] => [r, i]));

const pick = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)];
const between = (a: number, b: number): number => a + Math.random() * (b - a);
const angleTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

function nearestVenue(x: number, z: number): WorldVenue {
  let best = WORLD_VENUES[0];
  let bestD = Infinity;
  for (let i = 0; i < WORLD_VENUES.length; i++) {
    const v = WORLD_VENUES[i];
    const d = (v.x - x) ** 2 + (v.z - z) ** 2;
    if (d < bestD) {
      bestD = d;
      best = v;
    }
  }
  return best;
}

function chunkText(text: string): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && line.length + word.length > 95) {
      out.push(`${line}…`);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) out.push(line);
  return out.slice(0, 3);
}

export class OpenWorldPeople {
  readonly group = new THREE.Group();
  private peds: Ped[] = [];
  private bubbles: Bubble[] = [];
  private activeCount = 0;
  private readonly target: number;
  private region: WorldRegion = 'sierra';
  private player = new THREE.Vector3();
  private playerYaw = 0;
  private inMotorVehicle = false;
  private last = new THREE.Vector3(Infinity, 0, Infinity);
  private velX = 0;
  private velZ = 0;
  private speed = 0;
  private spawnTimer = 0;
  private socialTimer = 2;
  private approachTimer = 6;
  private commentTimer = 0;
  private talking: Ped | null = null;
  private lines: string[] = [];
  private line = 0;
  private lineTimer = 0;
  private reward = 0;
  private rewardTitle = '';
  lastMs = 0;

  constructor(private deps: PeopleDeps) {
    this.target = deps.lowPower ? 7 : 14;
    this.group.name = 'OpenWorldPeople';
    for (let i = 0; i < BUBBLES; i++) this.bubbles.push(this.createBubble());
  }

  update(dt: number, elapsed: number, player: THREE.Vector3, playerYaw = 0, inMotorVehicle = false): void {
    const start = performance.now();
    if (dt <= 0) return;
    this.playerYaw = playerYaw;
    this.inMotorVehicle = inMotorVehicle;
    const dx = player.x - this.last.x;
    const dz = player.z - this.last.z;
    const jumped = !(Math.hypot(dx, dz) < 8);
    const blend = Math.min(1, dt * 10);
    this.velX = jumped ? 0 : this.velX + (dx / dt - this.velX) * blend;
    this.velZ = jumped ? 0 : this.velZ + (dz / dt - this.velZ) * blend;
    this.speed = Math.hypot(this.velX, this.velZ);
    this.last.copy(player);
    this.player.copy(player);
    this.commentTimer -= dt;

    this.populate(dt);
    this.socialize(dt);
    for (let i = 0; i < this.peds.length; i++) {
      const ped = this.peds[i];
      if (ped.active) this.step(ped, dt, elapsed);
    }
    this.converse(dt);
    this.updateBubbles(dt);
    this.lastMs += (performance.now() - start - this.lastMs) * 0.05;
  }

  prompt(): string | null {
    if (this.talking) return 'Seguir conversando';
    const ped = this.nearest();
    return ped ? `${PROMPTS[ped.role]} ${ped.name}`.replace(' a el ', ' al ') : null;
  }

  hasNearbyPed(): boolean {
    return this.talking !== null || this.nearest() !== null;
  }

  /** Friendly GTA/RDR2-style quick greet to the closest pedestrian. */
  greetNearest(): boolean {
    const ped = this.nearest();
    if (!ped) return false;
    this.release(ped);
    ped.state = 'cheer';
    ped.timer = 2.8;
    ped.greetCooldown = 14;
    const text = pick(PRAISES);
    this.say(ped, text, 2.8, 3, 'praise');
    if (!ped.served) {
      ped.served = true;
      this.deps.onReward(5, '¡BUENA ONDA!');
    }
    return true;
  }

  /** Provoke / cachondear the closest pedestrian (deterministic reaction + Chapa heat). */
  provokeNearest(): boolean {
    const ped = this.nearest();
    if (!ped) return false;
    this.release(ped);
    if (this.talking === ped) this.talking = null;
    const dx = ped.x - this.player.x;
    const dz = ped.z - this.player.z;
    const d = Math.hypot(dx, dz) || 1;
    ped.vx = (dx / d) * 3.6;
    ped.vz = (dz / d) * 3.6;
    ped.state = 'flee';
    ped.timer = 4.2;
    ped.greetCooldown = 18;
    const text = pick(PROVOKES[this.region]);
    this.say(ped, text, 3.2, 3, 'provoke');
    this.deps.onChaos?.(1, '¡Relajo en la calle!');
    return true;
  }

  /** Chain reaction when the player honks a horn near pedestrians. */
  notifyHorn(x: number, z: number): void {
    let voiced = false;
    for (const ped of this.peds) {
      if (!ped.active || ped.state === 'dodge' || ped.state === 'flee') continue;
      const dx = ped.x - x;
      const dz = ped.z - z;
      const dist = Math.hypot(dx, dz);
      if (dist > 11) continue;
      const d = dist || 1;
      this.release(ped);
      if (this.talking === ped) this.talking = null;
      ped.vx = (dx / d) * 4.4;
      ped.vz = (dz / d) * 4.4;
      ped.state = 'dodge';
      ped.timer = 0.55;
      ped.greetCooldown = 10;
      if (!voiced) {
        this.say(ped, pick(SCARES), 2.4, 2, 'scare');
        voiced = true;
      }
    }
  }

  /** Chain reaction when the player performs an emote/dance near pedestrians. */
  notifyEmote(x: number, z: number): void {
    let voiced = false;
    for (const ped of this.peds) {
      if (!ped.active || ped.state === 'dodge' || ped.state === 'flee' || ped.state === 'talk') continue;
      if (Math.hypot(ped.x - x, ped.z - z) > 10) continue;
      this.release(ped);
      ped.state = 'cheer';
      ped.timer = 3.2;
      if (!voiced) {
        this.say(ped, pick(PRAISES), 2.6, 2, 'praise');
        voiced = true;
      }
    }
  }

  /** Chain reaction when a crash or police chase happens nearby. */
  notifyCommotion(x: number, z: number, radius = 14): void {
    let voiced = false;
    for (const ped of this.peds) {
      if (!ped.active || ped.state === 'flee') continue;
      const dx = ped.x - x;
      const dz = ped.z - z;
      const dist = Math.hypot(dx, dz);
      if (dist > radius) continue;
      const d = dist || 1;
      this.release(ped);
      if (this.talking === ped) this.talking = null;
      ped.vx = (dx / d) * 4.2;
      ped.vz = (dz / d) * 4.2;
      ped.state = 'flee';
      ped.timer = 4.5;
      if (!voiced) {
        this.say(ped, pick(SCARES), 2.6, 2, 'scare');
        voiced = true;
      }
    }
  }

  interact(): boolean {
    if (this.talking) {
      this.advance();
      return true;
    }
    const ped = this.nearest();
    if (!ped) return false;
    this.release(ped);
    this.talking = ped;
    ped.state = 'talk';
    this.compose(ped);
    this.line = -1;
    this.advance();
    return true;
  }

  stats() {
    return { active: this.activeCount, pooled: this.peds.length, ms: this.lastMs };
  }

  dispose(): void {
    for (const ped of this.peds) {
      (ped.rig.shadowMesh.material as THREE.Material).dispose();
      ped.rig.root.traverse((o) => {
        if ((o as THREE.SkinnedMesh).isSkinnedMesh) (o as THREE.SkinnedMesh).skeleton.dispose();
      });
    }
    for (const bubble of this.bubbles) {
      bubble.texture.dispose();
      bubble.sprite.material.dispose();
    }
    this.peds = [];
    this.group.removeFromParent();
  }

  private nearest(): Ped | null {
    let best: Ped | null = null;
    let bestD = TALK_RANGE;
    for (let i = 0; i < this.peds.length; i++) {
      const ped = this.peds[i];
      if (!ped.active || ped.state === 'dodge' || Math.abs(ped.y - this.player.y) > 2) continue;
      let d = Math.hypot(ped.x - this.player.x, ped.z - this.player.z);
      if (ped.state === 'wait') d -= 0.8;
      if (d < bestD) {
        bestD = d;
        best = ped;
      }
    }
    return best;
  }

  private compose(ped: Ped): void {
    const hello = pick(HELLOS[this.region]);
    this.reward = 0;
    this.rewardTitle = '';
    if (ped.served) {
      this.lines = [hello, 'Ya conversamos, mijo. ¡Que le vaya bonito!'];
      return;
    }
    const venue = nearestVenue(ped.x, ped.z);
    const fact = ERAS.find((e) => e.venue === venue.id)?.historicalFact;
    if (ped.role === 'seller') {
      this.lines = [hello, 'La espumilla y la empanada, a cinco platitas.', '¡Dios le pague! Y le puse yapita.'];
      this.reward = -5;
      this.rewardTitle = '¡QUÉ RICO!';
    } else if (ped.role === 'guide' && fact) {
      this.lines = [`${hello} Esto es cerca de ${venue.name}.`, ...chunkText(fact), 'Ahora ya sabe. ¡Cuente nomás!'];
      this.reward = 10;
      this.rewardTitle = 'DATO DESCUBIERTO';
    } else if (ped.role === 'lost') {
      let other = pick(WORLD_VENUES);
      if (other === venue) other = WORLD_VENUES[(WORLD_VENUES.indexOf(venue) + 1) % WORLD_VENUES.length];
      const ns = other.z < ped.z - 40 ? 'norte' : other.z > ped.z + 40 ? 'sur' : '';
      const ew = other.x < ped.x - 40 ? 'occidente' : other.x > ped.x + 40 ? 'oriente' : '';
      const way = [ns, ew].filter(Boolean).join(' y al ') || 'frente';
      this.lines = [`¿Sabe cómo llego a ${other.name}?`, `¿Al ${way}, como a ${Math.round(Math.hypot(other.x - ped.x, other.z - ped.z) / 10) * 10} metros? ¡Ele!`, 'Tome para la colita, por la ayuda.'];
      this.reward = 15;
      this.rewardTitle = 'BUENA ACCIÓN';
    } else if (ped.role === 'photo') {
      this.lines = [`${hello} Póngase aquí conmigo.`, 'Uno, dos, tres... ¡Whiskyyy!', '¡Quedó de una! Tome, por buena gente.'];
      this.reward = 10;
      this.rewardTitle = '¡FOTO DEL RECUERDO!';
    } else {
      this.lines = [hello, pick(CHATS), 'Bueno, me voy yendo. ¡Cuídese!'];
      this.reward = 5;
      this.rewardTitle = 'NUEVO PANA';
    }
  }

  private advance(): void {
    const ped = this.talking;
    if (!ped) return;
    this.line++;
    if (this.line >= this.lines.length) {
      this.talking = null;
      if (!ped.served && this.reward) this.deps.onReward(this.reward, this.rewardTitle);
      ped.served = true;
      ped.greetCooldown = 20;
      this.resume(ped);
      return;
    }
    this.lineTimer = 4.2;
    const cat: VoiceCategory = ped.role === 'seller' ? 'seller' : 'hello';
    this.say(ped, this.lines[this.line], 4.4, 3, this.line === 0 ? cat : undefined);
  }

  private converse(dt: number): void {
    const ped = this.talking;
    if (!ped) return;
    if (!ped.active || Math.hypot(ped.x - this.player.x, ped.z - this.player.z) > 7) {
      this.talking = null;
      if (ped.active) this.resume(ped);
      return;
    }
    this.lineTimer -= dt;
    if (this.lineTimer <= 0) this.advance();
  }

  private populate(dt: number): void {
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0 || this.activeCount >= this.target) return;
    const filling = this.activeCount < this.target / 2;
    this.spawnTimer = filling ? 0.05 : 0.35;
    this.region = nearestVenue(this.player.x, this.player.z).region;
    const first = this.spawn(filling ? 6 : SPAWN_HIDDEN, null);
    if (first && this.activeCount < this.target && Math.random() < 0.25) {
      const second = this.spawn(0, first);
      if (second) this.startChat(first, second);
    }
  }

  private spawn(minDistance: number, beside: Ped | null): Ped | null {
    const { x: px, z: pz, y: py } = this.player;
    let x = 0;
    let z = 0;
    let road = -1;
    let vertex = 0;
    let dir = 1;
    let side = 0;
    let venue: WorldVenue | null = null;
    if (beside) {
      const a = Math.random() * Math.PI * 2;
      x = beside.x + Math.sin(a) * 1.3;
      z = beside.z + Math.cos(a) * 1.3;
      ({ road, vertex, dir, side, venue } = beside);
    } else {
      const local = nearestVenue(px, pz);
      if (Math.abs(local.x - px) < 45 && Math.abs(local.z - pz) < 50 && Math.random() < 0.65) {
        venue = local;
        x = local.x + between(-23, 23);
        z = local.z + between(-4, 28);
      } else {
        const offset = Math.floor(Math.random() * SEGMENTS.length);
        for (let n = 0; n < SEGMENTS.length; n++) {
          const [r, i] = SEGMENTS[(offset + n) % SEGMENTS.length];
          const [ax, az] = WORLD_ROADS[r][i];
          const [bx, bz] = WORLD_ROADS[r][i + 1];
          const len = Math.hypot(bx - ax, bz - az);
          if (len < 1) continue;
          const ux = (bx - ax) / len;
          const uz = (bz - az) / len;
          const along = THREE.MathUtils.clamp((px - ax) * ux + (pz - az) * uz, 0, len);
          if (Math.hypot(ax + ux * along - px, az + uz * along - pz) > SPAWN_RANGE - 8) continue;
          const t = THREE.MathUtils.clamp(along + between(-SPAWN_HIDDEN - 6, SPAWN_HIDDEN + 6), 0, len);
          road = r;
          dir = Math.random() < 0.5 ? 1 : -1;
          vertex = dir > 0 ? i + 1 : i;
          side = ROAD_SIDE + Math.random() * 0.9;
          x = ax + ux * t - uz * side * dir;
          z = az + uz * t + ux * side * dir;
          break;
        }
        if (road < 0) return null;
      }
    }
    const distance = Math.hypot(x - px, z - pz);
    if (distance < minDistance || distance > SPAWN_RANGE || distance < 2.5) return null;
    const y = this.deps.walkable(x, z, beside ? beside.y : py);
    if (y === null) return null;
    const ped = this.acquire();
    ped.active = true;
    this.activeCount++;
    ped.role = pick(ROLES);
    ped.name = pick(NAMES);
    ped.x = x;
    ped.y = y;
    ped.z = z;
    ped.road = road;
    ped.vertex = vertex;
    ped.dir = dir;
    ped.side = side;
    ped.venue = venue;
    ped.pace = between(0.8, 1.5);
    ped.yaw = Math.random() * Math.PI * 2;
    ped.greetCooldown = between(0, 3);
    ped.partner = null;
    ped.served = false;
    this.retarget(ped, false);
    ped.state = 'walk';
    ped.timer = between(5, 14);
    ped.rig.root.position.set(x, y, z);
    ped.rig.root.rotation.y = ped.yaw;
    ped.rig.root.visible = true;
    return ped;
  }

  private acquire(): Ped {
    const looks = REGION_LOOKS[this.region];
    const wanted = pick(looks);
    let spare: Ped | null = null;
    let total = 0;
    for (const ped of this.peds) {
      if (ped.look === wanted) total++;
      if (ped.active) continue;
      if (ped.look === wanted) return ped;
      if (looks.includes(ped.look)) spare = ped;
    }
    if (spare && (total >= 3 || this.peds.length >= this.target + 8)) return spare;
    const rig = buildAnimatedCharacter(LOOKS[wanted], 'ally', this.deps.shadowTex, SCALE);
    rig.root.traverse((o) => {
      o.castShadow = false;
    });
    this.group.add(rig.root);
    const ped: Ped = {
      rig, look: wanted, active: false, state: 'idle', role: 'vecino', name: '', x: 0, y: 0, z: 0, yaw: 0, tx: 0, tz: 0,
      road: -1, vertex: 0, dir: 1, side: 0, venue: null, pace: 1, timer: 0, walkPhase: Math.random() * 6,
      greetCooldown: 0, vx: 0, vz: 0, partner: null, lead: false, served: false,
    };
    this.peds.push(ped);
    return ped;
  }

  private despawn(ped: Ped): void {
    this.release(ped);
    if (this.talking === ped) this.talking = null;
    ped.active = false;
    ped.rig.root.visible = false;
    this.activeCount--;
    for (const bubble of this.bubbles) if (bubble.owner === ped) bubble.ttl = 0;
  }

  private retarget(ped: Ped, turnBack: boolean): void {
    if (ped.road < 0) {
      const v = ped.venue ?? nearestVenue(ped.x, ped.z);
      ped.tx = v.x + between(-23, 23);
      ped.tz = v.z + between(-4, 28);
      return;
    }
    const road = WORLD_ROADS[ped.road];
    if (turnBack) {
      ped.vertex -= ped.dir;
      ped.dir = -ped.dir;
    } else if (Math.hypot(ped.tx - ped.x, ped.tz - ped.z) < 1) {
      if (ped.vertex + ped.dir < 0 || ped.vertex + ped.dir >= road.length) ped.dir = -ped.dir;
      ped.vertex += ped.dir;
    }
    ped.vertex = THREE.MathUtils.clamp(ped.vertex, 0, road.length - 1);
    const [bx, bz] = road[ped.vertex];
    const [ax, az] = road[THREE.MathUtils.clamp(ped.vertex - ped.dir, 0, road.length - 1)];
    const len = Math.hypot(bx - ax, bz - az) || 1;
    ped.tx = bx - ((bz - az) / len) * ped.side;
    ped.tz = bz + ((bx - ax) / len) * ped.side;
  }

  private resume(ped: Ped): void {
    ped.state = 'walk';
    ped.timer = between(6, 16);
  }

  private release(ped: Ped): void {
    const other = ped.partner;
    if (!other) return;
    ped.partner = null;
    other.partner = null;
    if (other.state === 'chat') this.resume(other);
    if (ped.state === 'chat') this.resume(ped);
  }

  private startChat(a: Ped, b: Ped): void {
    a.state = b.state = 'chat';
    a.partner = b;
    b.partner = a;
    a.lead = true;
    b.lead = false;
    a.timer = b.timer = between(8, 16);
  }

  private socialize(dt: number): void {
    this.socialTimer -= dt;
    this.approachTimer -= dt;
    if (this.socialTimer <= 0) {
      this.socialTimer = 1.5;
      for (let i = 0; i < this.peds.length; i++) {
        const a = this.peds[i];
        if (!a.active || (a.state !== 'walk' && a.state !== 'idle')) continue;
        for (let j = i + 1; j < this.peds.length; j++) {
          const b = this.peds[j];
          if (!b.active || (b.state !== 'walk' && b.state !== 'idle')) continue;
          if (Math.hypot(a.x - b.x, a.z - b.z) < 4 && Math.abs(a.y - b.y) < 1 && Math.random() < 0.3) {
            this.startChat(a, b);
            return;
          }
        }
      }
    }
    if (this.approachTimer > 0 || this.talking || this.speed > 4) return;
    this.approachTimer = 2;
    for (let i = 0; i < this.peds.length; i++) {
      const ped = this.peds[i];
      if (!ped.active || ped.served || (ped.state !== 'walk' && ped.state !== 'idle')) continue;
      const d = Math.hypot(ped.x - this.player.x, ped.z - this.player.z);
      if (d > 18 || d < 3 || Math.abs(ped.y - this.player.y) > 1.5) continue;
      ped.state = 'approach';
      ped.timer = 14;
      this.approachTimer = between(16, 28);
      return;
    }
  }

  private move(ped: Ped, x: number, z: number): boolean {
    const y = this.deps.walkable(x, z, ped.y);
    if (y === null || Math.abs(y - ped.y) > 0.9) return false;
    ped.x = x;
    ped.y = y;
    ped.z = z;
    return true;
  }

  private step(ped: Ped, dt: number, elapsed: number): void {
    const toX = this.player.x - ped.x;
    const toZ = this.player.z - ped.z;
    const distance = Math.hypot(toX, toZ);
    if (distance > DESPAWN_RANGE) {
      this.despawn(ped);
      return;
    }
    const level = Math.abs(this.player.y - ped.y) < 2;
    const facePlayer = Math.atan2(toX, toZ);
    ped.timer -= dt;
    ped.greetCooldown -= dt;

    if (level && ped.state !== 'dodge') {
      const closing = this.velX * -toX + this.velZ * -toZ > 0;
      const scared = this.inMotorVehicle && this.speed > 13.5 && distance < 4.5 && closing;
      if (scared || (distance < 0.85 && this.speed > 0.8)) {
        this.release(ped);
        if (this.talking === ped) this.talking = null;
        const len = this.speed || 1;
        const flank = this.velX * -toZ - this.velZ * -toX > 0 ? 1 : -1;
        const push = scared ? 6 : 2.2;
        ped.vx = (-this.velZ / len) * flank * push;
        ped.vz = (this.velX / len) * flank * push;
        ped.state = 'dodge';
        ped.timer = 0.5;
        ped.greetCooldown = 8;
        this.say(ped, pick(scared ? SCARES : BUMPS[this.region]), 2.4, 2, scared ? 'scare' : 'bump');
        // Only raise Chapa wanted stars if driving a motor vehicle recklessly fast, NEVER on foot or bicycle!
        if (scared && this.speed > 17) {
          this.deps.onChaos?.(1, '¡Conducción temeraria!');
        }
      } else if (distance < 6.5 && ped.greetCooldown <= 0 && (ped.state === 'walk' || ped.state === 'idle')) {
        ped.greetCooldown = between(28, 46);
        if (this.commentTimer <= 0) {
          this.commentTimer = 4.6;
          ped.state = 'greet';
          ped.timer = 2.6;
          const cat: VoiceCategory =
            ped.role === 'seller' ? 'seller' : Math.random() < 0.38 ? 'chat' : 'hello';
          this.say(ped, pick(cat === 'chat' ? CHATS : HELLOS[this.region]), 2.8, 1, cat);
        }
      }
    }

    let speed = 0;
    let yaw = ped.yaw;
    if (ped.state === 'walk' || ped.state === 'approach') {
      const approaching = ped.state === 'approach';
      const gx = approaching ? toX : ped.tx - ped.x;
      const gz = approaching ? toZ : ped.tz - ped.z;
      const left = Math.hypot(gx, gz);
      speed = approaching ? 2.4 : ped.pace;
      if (approaching && left < 2) {
        speed = 0;
        ped.state = 'wait';
        ped.timer = 9;
        this.say(ped, pick(OPENERS[ped.role]), 4, 2);
      } else if (approaching && (ped.timer <= 0 || left > 26)) {
        this.resume(ped);
      } else if (!approaching && left < 0.8) {
        this.retarget(ped, false);
        if (ped.road < 0) {
          ped.state = 'idle';
          ped.timer = between(1.5, 5);
        }
      } else {
        yaw = Math.atan2(gx, gz);
        if (!this.move(ped, ped.x + (gx / left) * speed * dt, ped.z + (gz / left) * speed * dt)) {
          speed = 0;
          if (approaching) this.resume(ped);
          else this.retarget(ped, true);
        } else if (!approaching && ped.timer <= 0) {
          ped.state = 'idle';
          ped.timer = between(2, 5);
        }
      }
    } else if (ped.state === 'idle') {
      if (ped.timer <= 0) this.resume(ped);
    } else if (ped.state === 'greet') {
      yaw = facePlayer;
      if (ped.timer <= 0) this.resume(ped);
    } else if (ped.state === 'wait') {
      yaw = facePlayer;
      if (ped.timer <= 0 || distance > 9) {
        ped.greetCooldown = 32;
        this.resume(ped);
      }
    } else if (ped.state === 'talk') {
      yaw = facePlayer;
      if (this.talking !== ped) this.resume(ped);
    } else if (ped.state === 'chat') {
      const other = ped.partner;
      if (!other || ped.timer <= 0) {
        this.release(ped);
        this.resume(ped);
      } else {
        const gx = other.x - ped.x;
        const gz = other.z - ped.z;
        const gap = Math.hypot(gx, gz);
        yaw = Math.atan2(gx, gz);
        if (gap > 1.5 && this.move(ped, ped.x + (gx / gap) * dt, ped.z + (gz / gap) * dt)) speed = 1;
        if (distance < 20 && this.commentTimer <= 0 && Math.random() < dt * 0.45) {
          this.commentTimer = 5.2;
          this.say(Math.random() < 0.5 ? ped : other, pick(CHATS), 2.6, 0, 'chat');
        }
      }
    } else if (ped.state === 'flee') {
      yaw = Math.atan2(ped.vx, ped.vz);
      speed = 3.4;
      if (!this.move(ped, ped.x + ped.vx * dt, ped.z + ped.vz * dt)) {
        ped.vx = -ped.vx;
        ped.vz = -ped.vz;
      }
      if (ped.timer <= 0 || distance > 24) this.resume(ped);
    } else if (ped.state === 'cheer') {
      yaw = facePlayer;
      if (ped.timer <= 0) this.resume(ped);
    } else {
      yaw = facePlayer;
      this.move(ped, ped.x + ped.vx * dt, ped.z + ped.vz * dt);
      if (ped.timer <= 0) {
        ped.state = 'greet';
        ped.timer = 1.6;
      }
    }

    ped.yaw = yaw;
    const { rig } = ped;
    const hop = ped.state === 'dodge' ? Math.sin(Math.PI * THREE.MathUtils.clamp(ped.timer / 0.5, 0, 1)) * 0.45 : 0;
    rig.root.position.set(ped.x, ped.y + hop, ped.z);
    rig.root.rotation.y += angleTo(rig.root.rotation.y, yaw) * Math.min(1, dt * 7);
    if (speed > 0) ped.walkPhase += dt * speed * 4.2;
    if (distance > ANIM_RANGE) return;

    const talking = ped.state === 'talk' || ped.state === 'wait' || ped.state === 'cheer' || (ped.state === 'chat' && speed === 0 && Math.sin(elapsed * 1.3 + (ped.lead ? 0 : Math.PI)) > 0);
    animateCharacterRig(rig, dt, elapsed, speed, ped.walkPhase, { talking, inAir: hop > 0.1, baseScale: SCALE });
    if (ped.state === 'greet' || ped.state === 'cheer' || (ped.state === 'wait' && ped.timer > 7.4)) {
      rig.rightArm.rotation.set(-0.2, 0, 2.5);
      rig.joints.elbowR.rotation.set(-0.5 - Math.sin(elapsed * 9) * 0.35, 0, 0);
      if (ped.state === 'cheer') {
        rig.leftArm.rotation.set(-0.2, 0, -2.5);
        rig.joints.elbowL.rotation.set(-0.5 - Math.cos(elapsed * 9) * 0.35, 0, 0);
      }
    } else if (distance < 7 && level && ped.state !== 'chat') {
      rig.headGroup.rotation.y = THREE.MathUtils.clamp(angleTo(rig.root.rotation.y, facePlayer), -0.9, 0.9);
    }
  }

  private createBubble(): Bubble {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 224;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
    sprite.center.set(0.5, 0);
    sprite.scale.set(3.8, 3.8 * (224 / 512), 1);
    sprite.renderOrder = 20;
    sprite.visible = false;
    this.group.add(sprite);
    return { sprite, canvas, texture, owner: null, ttl: 0, priority: 0 };
  }

  private say(ped: Ped, text: string, seconds: number, priority: number, voiceCategory?: VoiceCategory): void {
    let slot: Bubble | null = null;
    for (const bubble of this.bubbles) {
      if (bubble.owner === ped) {
        if (bubble.ttl > 0 && bubble.priority > priority) return;
        slot = bubble;
        break;
      }
      if (!slot || bubble.priority * 100 + bubble.ttl < slot.priority * 100 + slot.ttl) slot = bubble;
    }
    if (!slot || (slot.owner !== ped && slot.ttl > 0 && slot.priority > priority)) return;
    slot.owner = ped;
    slot.ttl = seconds;
    slot.priority = priority;
    this.draw(slot, text);
    if (voiceCategory) {
      streetVoiceEngine.speakCategory(
        voiceCategory,
        this.region,
        { x: ped.x, z: ped.z },
        { x: this.player.x, z: this.player.z },
        this.playerYaw,
        priority >= 3 ? 650 : 1800,
        text,
      );
    }
  }

  private draw(bubble: Bubble, text: string): void {
    const ctx = bubble.canvas.getContext('2d');
    if (!ctx) return;
    const { width, height } = bubble.canvas;
    ctx.clearRect(0, 0, width, height);
    ctx.font = '700 32px system-ui, sans-serif';
    const lines: string[] = [];
    let line = '';
    for (const word of text.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > width - 48) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
    const shown = lines.slice(0, 5);
    let widest = 0;
    for (const l of shown) widest = Math.max(widest, ctx.measureText(l).width);
    const w = Math.min(width - 8, widest + 44);
    const h = shown.length * 36 + 24;
    const top = height - 20 - h;
    ctx.fillStyle = '#fffdf5';
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect((width - w) / 2, top, w, h, 20);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(width / 2 - 14, top + h - 2);
    ctx.lineTo(width / 2, height - 3);
    ctx.lineTo(width / 2 + 14, top + h - 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(width / 2 - 12, top + h - 6, 24, 5);
    ctx.fillStyle = '#1c1917';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < shown.length; i++) ctx.fillText(shown[i], width / 2, top + 30 + i * 36);
    bubble.texture.needsUpdate = true;
  }

  private updateBubbles(dt: number): void {
    for (const bubble of this.bubbles) {
      bubble.ttl = Math.max(0, bubble.ttl - dt);
      const ped = bubble.owner;
      const shown = bubble.ttl > 0 && !!ped && ped.active && Math.hypot(ped.x - this.player.x, ped.z - this.player.z) < 24;
      bubble.sprite.visible = shown;
      if (shown) bubble.sprite.position.set(ped.x, ped.rig.root.position.y + 2.05, ped.z);
    }
  }
}
