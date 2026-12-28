import type { WorldRegion } from './engine/openWorldLayout';

export type VoiceCategory =
  | 'hello'
  | 'chat'
  | 'bump'
  | 'scare'
  | 'provoke'
  | 'praise'
  | 'seller'
  | 'driver'
  | 'chapa'
  | 'radio';

export interface VoiceLineSpec {
  id: string;
  region?: WorldRegion;
  category: VoiceCategory;
  text: string;
  /** Direction prompt for Gemini TTS so the delivery sounds authentically Ecuadorian. */
  stylePrompt: string;
  /** Gemini TTS prebuilt voice name. */
  voice: 'Puck' | 'Kore' | 'Fenrir' | 'Aoede' | 'Zephyr' | 'Charon' | 'Leda' | 'Orus';
  /** Fallback Web Speech pitch (0.7..1.35) and rate (0.9..1.2). */
  pitch: number;
  rate: number;
}

export const VOICE_CATALOG: readonly VoiceLineSpec[] = [
  // --- SIERRA ---
  {
    id: 'sierra_hello_1',
    region: 'sierra',
    category: 'hello',
    text: '¡Buenas, veci! ¿Todo tranquilo por acá?',
    stylePrompt: 'Di con acento quiteño de Ecuador, cálido y amigable',
    voice: 'Kore',
    pitch: 1.08,
    rate: 1.02,
  },
  {
    id: 'sierra_hello_2',
    region: 'sierra',
    category: 'hello',
    text: '¡Qué fue, mijín! Achachay, qué frío está haciendo.',
    stylePrompt: 'Di con acento serrano ecuatoriano natural, casual y cercano',
    voice: 'Puck',
    pitch: 0.96,
    rate: 1.04,
  },
  {
    id: 'sierra_hello_3',
    region: 'sierra',
    category: 'hello',
    text: '¡Ele, qué gusto verle! Siga nomás con confianza.',
    stylePrompt: 'Di con acento ecuatoriano de la Sierra, amable y respetuoso',
    voice: 'Aoede',
    pitch: 1.12,
    rate: 1.0,
  },
  {
    id: 'sierra_bump_1',
    region: 'sierra',
    category: 'bump',
    text: '¡Ayayay! Más despacito, veci, casi me bota.',
    stylePrompt: 'Di sorprendido y ligeramente molesto, con acento quiteño',
    voice: 'Kore',
    pitch: 1.1,
    rate: 1.08,
  },
  {
    id: 'sierra_bump_2',
    region: 'sierra',
    category: 'bump',
    text: '¡Chuta, fíjese por dónde anda pues!',
    stylePrompt: 'Di molesto en la calle, con acento ecuatoriano',
    voice: 'Fenrir',
    pitch: 0.9,
    rate: 1.08,
  },
  {
    id: 'sierra_provoke_1',
    region: 'sierra',
    category: 'provoke',
    text: '¡Oiga, qué le pasa! No venga a hacer relajo aquí.',
    stylePrompt: 'Di indignado y firme, con acento quiteño',
    voice: 'Fenrir',
    pitch: 0.88,
    rate: 1.06,
  },
  {
    id: 'sierra_provoke_2',
    region: 'sierra',
    category: 'provoke',
    text: '¡Ya va a ver, ahorita le llamo al chapa!',
    stylePrompt: 'Di enojado advirtiendo a alguien en la calle, acento ecuatoriano',
    voice: 'Kore',
    pitch: 1.15,
    rate: 1.1,
  },

  // --- COSTA ---
  {
    id: 'costa_hello_1',
    region: 'costa',
    category: 'hello',
    text: '¡Habla, pana! ¿Todo bien, mi llave?',
    stylePrompt: 'Di con acento guayaquileño de la Costa de Ecuador, alegre y relajado',
    voice: 'Puck',
    pitch: 0.98,
    rate: 1.08,
  },
  {
    id: 'costa_hello_2',
    region: 'costa',
    category: 'hello',
    text: '¡Qué más, ñaño! Qué calor que hace hoy, de ley.',
    stylePrompt: 'Di con acento costeño ecuatoriano natural, expresivo',
    voice: 'Zephyr',
    pitch: 1.06,
    rate: 1.06,
  },
  {
    id: 'costa_bump_1',
    region: 'costa',
    category: 'bump',
    text: '¡Oe, suave, pana! ¡Mosca por dónde pisas!',
    stylePrompt: 'Di con tono callejero guayaquileño, reaccionando a un empujón',
    voice: 'Orus',
    pitch: 0.92,
    rate: 1.12,
  },
  {
    id: 'costa_provoke_1',
    region: 'costa',
    category: 'provoke',
    text: '¡Habla serio, loco! ¿Qué te pasa, buscas pito?',
    stylePrompt: 'Di retador y molesto con acento guayaquileño',
    voice: 'Orus',
    pitch: 0.88,
    rate: 1.12,
  },

  // --- AMAZONIA ---
  {
    id: 'amazonia_hello_1',
    region: 'amazonia',
    category: 'hello',
    text: '¡Alli puncha, amigo! Bienvenido a la selva.',
    stylePrompt: 'Di cálido y hospitalario, con acento ecuatoriano amazónico',
    voice: 'Leda',
    pitch: 1.05,
    rate: 1.0,
  },
  {
    id: 'amazonia_bump_1',
    region: 'amazonia',
    category: 'bump',
    text: '¡Cuidado, compañero! Despacito nomás.',
    stylePrompt: 'Di sorprendido pero tranquilo, con acento ecuatoriano',
    voice: 'Charon',
    pitch: 0.94,
    rate: 1.02,
  },

  // --- GALAPAGOS ---
  {
    id: 'galapagos_hello_1',
    region: 'galapagos',
    category: 'hello',
    text: '¡Bienvenido a las islas! Cuidado con las iguanas, porfa.',
    stylePrompt: 'Di entusiasta y amable, como guía turístico en Galápagos',
    voice: 'Aoede',
    pitch: 1.08,
    rate: 1.04,
  },
  {
    id: 'galapagos_bump_1',
    region: 'galapagos',
    category: 'bump',
    text: '¡Ey, despacio! Estamos en reserva natural.',
    stylePrompt: 'Di con tono de advertencia amable',
    voice: 'Zephyr',
    pitch: 1.04,
    rate: 1.06,
  },

  // --- GENERAL STREET REACTIONS ---
  {
    id: 'scare_1',
    category: 'scare',
    text: '¡Cuidado, mijo! ¡Casi me lleva, ve!',
    stylePrompt: 'Grita asustado saltando fuera del camino de un vehículo, acento ecuatoriano',
    voice: 'Kore',
    pitch: 1.18,
    rate: 1.15,
  },
  {
    id: 'scare_2',
    category: 'scare',
    text: '¡Jesús, María y José! ¡Baje la velocidad!',
    stylePrompt: 'Grita alarmado en la calle, acento ecuatoriano',
    voice: 'Aoede',
    pitch: 1.16,
    rate: 1.14,
  },
  {
    id: 'praise_1',
    category: 'praise',
    text: '¡Esooo! ¡Qué buena onda, siga así, pana!',
    stylePrompt: 'Aplaude y anima alegremente en la calle, acento ecuatoriano',
    voice: 'Puck',
    pitch: 1.04,
    rate: 1.08,
  },
  {
    id: 'seller_1',
    category: 'seller',
    text: '¡Espumillaaa, empanadas de viento calientitas! ¡Venga, mijo!',
    stylePrompt: 'Pregona alegremente como vendedor ambulante en Quito',
    voice: 'Leda',
    pitch: 1.12,
    rate: 1.04,
  },
  {
    id: 'chat_1',
    category: 'chat',
    text: 'Dizque van a arreglar la calle esta semana... ¡qué bestia!',
    stylePrompt: 'Conversa casualmente con un vecino en la acera, acento ecuatoriano',
    voice: 'Charon',
    pitch: 0.95,
    rate: 1.02,
  },

  // --- TRAFFIC DRIVERS ---
  {
    id: 'driver_honk_1',
    category: 'driver',
    text: '¡Oiga, quítese de la vía que voy con carrera!',
    stylePrompt: 'Grita desde la ventana de un taxi amarillo, apurado, acento ecuatoriano',
    voice: 'Fenrir',
    pitch: 0.9,
    rate: 1.1,
  },
  {
    id: 'driver_honk_2',
    category: 'driver',
    text: '¡Mueve, pana, que se me va el semáforo!',
    stylePrompt: 'Grita impaciente como chofer de bus ecuatoriano',
    voice: 'Orus',
    pitch: 0.88,
    rate: 1.12,
  },

  // --- CHAPA / POLICIA ---
  {
    id: 'chapa_alert_1',
    category: 'chapa',
    text: '¡Alto ahí, ciudadano! ¡Deténgase inmediatamente!',
    stylePrompt: 'Habla con autoridad de policía ecuatoriano dando la voz de alto',
    voice: 'Fenrir',
    pitch: 0.86,
    rate: 1.06,
  },
  {
    id: 'chapa_chase_1',
    category: 'chapa',
    text: '¡Central, tenemos un relajo en la vía! ¡Solicito apoyo!',
    stylePrompt: 'Habla por radio policial con urgencia, acento ecuatoriano',
    voice: 'Orus',
    pitch: 0.88,
    rate: 1.1,
  },
  {
    id: 'chapa_clear_1',
    category: 'chapa',
    text: 'Central, sospechoso perdido de vista. Retomamos patrullaje.',
    stylePrompt: 'Habla tranquilo por radio policial cerrando un operativo',
    voice: 'Charon',
    pitch: 0.92,
    rate: 1.0,
  },

  // --- RADIO NOTICIAS ECUADOR ---
  {
    id: 'radio_news_1',
    category: 'radio',
    text: '¡Buenas, Ecuador! Estás escuchando Radio Carondelet FM, desde la Mitad del Mundo hasta Galápagos.',
    stylePrompt: 'Habla con voz enérgica de locutor de radio ecuatoriana',
    voice: 'Puck',
    pitch: 0.96,
    rate: 1.04,
  },
  {
    id: 'radio_news_2',
    category: 'radio',
    text: 'Atención conductores: tráfico movido en la Panamericana y lluvia ligera camino a la Amazonía. ¡Manejen con cuidado!',
    stylePrompt: 'Habla como presentadora profesional de boletín de tránsito en radio ecuatoriana',
    voice: 'Zephyr',
    pitch: 1.04,
    rate: 1.05,
  },
  {
    id: 'radio_news_3',
    category: 'radio',
    text: '¡Última hora! Reportan tremendo relajo en las calles del centro, los agentes ya están en operativo.',
    stylePrompt: 'Habla con emoción de boletín de última hora en radio',
    voice: 'Kore',
    pitch: 1.08,
    rate: 1.08,
  },
];

const BY_ID = new Map<string, VoiceLineSpec>(VOICE_CATALOG.map((v) => [v.id, v]));

export function getVoiceLineById(id: string): VoiceLineSpec | undefined {
  return BY_ID.get(id);
}

export function pickVoiceLine(category: VoiceCategory, region?: WorldRegion): VoiceLineSpec {
  const regional = region
    ? VOICE_CATALOG.filter((v) => v.category === category && v.region === region)
    : [];
  const pool =
    regional.length > 0
      ? regional
      : VOICE_CATALOG.filter((v) => v.category === category);
  if (pool.length === 0) return VOICE_CATALOG[0];
  return pool[Math.floor(Math.random() * pool.length)];
}
