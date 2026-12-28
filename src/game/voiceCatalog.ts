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
    id: 'sierra_hello_4',
    region: 'sierra',
    category: 'hello',
    text: '¡Hola, caserito! Hoy está linda la tarde por Quito.',
    stylePrompt: 'Di con acento quiteño cálido y sonriente',
    voice: 'Leda',
    pitch: 1.06,
    rate: 1.02,
  },
  {
    id: 'sierra_hello_5',
    region: 'sierra',
    category: 'hello',
    text: '¡Qué más, pana! Pilas con el tráfico bajando al centro.',
    stylePrompt: 'Di con acento quiteño juvenil y relajado',
    voice: 'Puck',
    pitch: 0.98,
    rate: 1.05,
  },
  {
    id: 'sierra_hello_6',
    region: 'sierra',
    category: 'hello',
    text: '¡Ve, qué elegancia! Así da gusto salir a pasear.',
    stylePrompt: 'Di con acento serrano ecuatoriano simpático',
    voice: 'Kore',
    pitch: 1.1,
    rate: 1.03,
  },
  {
    id: 'sierra_hello_7',
    region: 'sierra',
    category: 'hello',
    text: '¡Saluditos, compadre! ¿Ya probó el hornado de la esquina?',
    stylePrompt: 'Di con acento ecuatoriano tradicional y jovial',
    voice: 'Charon',
    pitch: 0.94,
    rate: 1.01,
  },
  {
    id: 'sierra_hello_8',
    region: 'sierra',
    category: 'hello',
    text: '¡Buenas tardes, vecino! ¿Yendo al norte o al sur?',
    stylePrompt: 'Di amablemente con acento quiteño',
    voice: 'Aoede',
    pitch: 1.08,
    rate: 1.0,
  },
  {
    id: 'sierra_hello_9',
    region: 'sierra',
    category: 'hello',
    text: '¡A la orden, veci! Si necesita dirección aquí estamos.',
    stylePrompt: 'Di servicial con acento de la Sierra ecuatoriana',
    voice: 'Zephyr',
    pitch: 1.05,
    rate: 1.02,
  },
  {
    id: 'sierra_hello_10',
    region: 'sierra',
    category: 'hello',
    text: '¡Qué solazo el de hoy! Parece verano en plena Sierra.',
    stylePrompt: 'Di animado mirando el cielo, acento quiteño',
    voice: 'Fenrir',
    pitch: 0.95,
    rate: 1.03,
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
    id: 'costa_hello_3',
    region: 'costa',
    category: 'hello',
    text: '¡Oye, mi llave! ¿Vamos por un encebollado bien cargado?',
    stylePrompt: 'Di alegre con acento guayaquileño',
    voice: 'Orus',
    pitch: 0.94,
    rate: 1.08,
  },
  {
    id: 'costa_hello_4',
    region: 'costa',
    category: 'hello',
    text: '¡Bacanísimo ese paseo por el Malecón, loco!',
    stylePrompt: 'Di entusiasta con acento costeño',
    voice: 'Puck',
    pitch: 1.0,
    rate: 1.08,
  },
  {
    id: 'costa_hello_5',
    region: 'costa',
    category: 'hello',
    text: '¡Todo chévere, mi pana! Cuídate bastante por la vía.',
    stylePrompt: 'Di amigable con acento guayaquileño',
    voice: 'Leda',
    pitch: 1.08,
    rate: 1.05,
  },
  {
    id: 'costa_hello_6',
    region: 'costa',
    category: 'hello',
    text: '¡Ey, pilas, ñaño! Qué buena pinta te cargas hoy.',
    stylePrompt: 'Di bromista y cálido, acento costeño',
    voice: 'Kore',
    pitch: 1.1,
    rate: 1.07,
  },
  {
    id: 'costa_hello_7',
    region: 'costa',
    category: 'hello',
    text: '¡Qué fue, broder! Un jugo de coco heladito cae preciso.',
    stylePrompt: 'Di relajado con acento de la Costa ecuatoriana',
    voice: 'Charon',
    pitch: 0.93,
    rate: 1.05,
  },
  {
    id: 'costa_hello_8',
    region: 'costa',
    category: 'hello',
    text: '¡Saludos desde la Perla del Pacífico, mi rey!',
    stylePrompt: 'Di orgulloso y alegre, acento guayaquileño',
    voice: 'Aoede',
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
    id: 'amazonia_hello_2',
    region: 'amazonia',
    category: 'hello',
    text: '¡Bienvenido al Oriente! Aquí el aire es puro y fresco.',
    stylePrompt: 'Di hospitalario con acento amazónico ecuatoriano',
    voice: 'Aoede',
    pitch: 1.08,
    rate: 1.0,
  },
  {
    id: 'amazonia_hello_3',
    region: 'amazonia',
    category: 'hello',
    text: '¡Qué gusto, compañero! ¿Ya probó el maito de tilapia?',
    stylePrompt: 'Di amigable invitando a comer comida amazónica',
    voice: 'Puck',
    pitch: 0.98,
    rate: 1.02,
  },
  {
    id: 'amazonia_hello_4',
    region: 'amazonia',
    category: 'hello',
    text: '¡Hola, pana! Si llueve no se asuste, así mismo es la selva.',
    stylePrompt: 'Di sonriente con acento ecuatoriano del Oriente',
    voice: 'Kore',
    pitch: 1.06,
    rate: 1.02,
  },
  {
    id: 'amazonia_hello_5',
    region: 'amazonia',
    category: 'hello',
    text: '¡Pase nomás, amigo, aquí todos somos familia!',
    stylePrompt: 'Di cálido y cercano, acento amazónico',
    voice: 'Charon',
    pitch: 0.94,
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
    id: 'galapagos_hello_2',
    region: 'galapagos',
    category: 'hello',
    text: '¡Qué maravilla está el mar hoy! Perfecto para navegar.',
    stylePrompt: 'Di relajado junto al mar en Galápagos',
    voice: 'Puck',
    pitch: 0.98,
    rate: 1.03,
  },
  {
    id: 'galapagos_hello_3',
    region: 'galapagos',
    category: 'hello',
    text: '¡Hola, viajero! Respete a los lobos marinos en el muelle.',
    stylePrompt: 'Di como guardaparque amable de Galápagos',
    voice: 'Leda',
    pitch: 1.06,
    rate: 1.02,
  },
  {
    id: 'galapagos_hello_4',
    region: 'galapagos',
    category: 'hello',
    text: '¡Disfrute las Encantadas! No hay otro lugar así en el mundo.',
    stylePrompt: 'Di orgulloso y alegre, acento ecuatoriano',
    voice: 'Zephyr',
    pitch: 1.04,
    rate: 1.04,
  },
  {
    id: 'galapagos_hello_5',
    region: 'galapagos',
    category: 'hello',
    text: '¡Buenos días! Hoy se vieron tortugas gigantes por el sendero.',
    stylePrompt: 'Di emocionado como guía naturalista',
    voice: 'Kore',
    pitch: 1.08,
    rate: 1.03,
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
    id: 'scare_3',
    category: 'scare',
    text: '¡Ay, Diosito! ¡Frene pues, qué le pasa!',
    stylePrompt: 'Grita asustado esquivando un auto, acento ecuatoriano',
    voice: 'Leda',
    pitch: 1.18,
    rate: 1.15,
  },
  {
    id: 'scare_4',
    category: 'scare',
    text: '¡Oe, loco, casi me haces tortilla! ¡Frena!',
    stylePrompt: 'Grita molesto y asustado, acento guayaquileño',
    voice: 'Orus',
    pitch: 0.94,
    rate: 1.14,
  },
  {
    id: 'scare_5',
    category: 'scare',
    text: '¡Chuta madre, qué susto me pegó, vecino!',
    stylePrompt: 'Grita sobresaltado en la calle, acento quiteño',
    voice: 'Fenrir',
    pitch: 0.92,
    rate: 1.12,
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
    id: 'praise_2',
    category: 'praise',
    text: '¡Qué bestia, usted sí que le pone sabor a la calle!',
    stylePrompt: 'Ríe y felicita emocionado, acento quiteño',
    voice: 'Kore',
    pitch: 1.1,
    rate: 1.06,
  },
  {
    id: 'praise_3',
    category: 'praise',
    text: '¡Bacanísimo, ñaño! ¡Para subirlo directo a EcuTok!',
    stylePrompt: 'Celebra entusiasmado con acento costeño',
    voice: 'Zephyr',
    pitch: 1.08,
    rate: 1.08,
  },
  {
    id: 'praise_4',
    category: 'praise',
    text: '¡Bravo, compadre! ¡Así se representa al Ecuador!',
    stylePrompt: 'Aplaude orgulloso en la plaza, acento ecuatoriano',
    voice: 'Charon',
    pitch: 0.96,
    rate: 1.04,
  },
  {
    id: 'praise_5',
    category: 'praise',
    text: '¡De ley, mi llave! ¡Qué tremendo estilo!',
    stylePrompt: 'Anima con buena vibra, acento ecuatoriano',
    voice: 'Orus',
    pitch: 0.94,
    rate: 1.06,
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
    id: 'seller_2',
    category: 'seller',
    text: '¡Choclito con queso, mote con chicharrón recién hechito!',
    stylePrompt: 'Pregona comida típica en el mercado, acento serrano',
    voice: 'Kore',
    pitch: 1.1,
    rate: 1.04,
  },
  {
    id: 'seller_3',
    category: 'seller',
    text: '¡Helados de paila de Ibarra, de mora y guanábana, lleve!',
    stylePrompt: 'Pregona helados tradicionales con alegría',
    voice: 'Aoede',
    pitch: 1.12,
    rate: 1.05,
  },
  {
    id: 'seller_4',
    category: 'seller',
    text: '¡Morocho calientito con empanada de verde, acérquese veci!',
    stylePrompt: 'Pregona con tono acogedor en la tarde quiteña',
    voice: 'Zephyr',
    pitch: 1.06,
    rate: 1.03,
  },
  {
    id: 'seller_5',
    category: 'seller',
    text: '¡Maduro con queso al carbón, bien doradito, pase nomás!',
    stylePrompt: 'Pregona en la esquina con acento costeño',
    voice: 'Puck',
    pitch: 1.0,
    rate: 1.06,
  },
  {
    id: 'seller_6',
    category: 'seller',
    text: '¡Corviches, bolones y cafecito pasado, a dólar cincuenta!',
    stylePrompt: 'Pregona desayuno costeño con energía',
    voice: 'Orus',
    pitch: 0.95,
    rate: 1.08,
  },
  {
    id: 'seller_7',
    category: 'seller',
    text: '¡Ponchos, sombreros de paja toquilla y recuerdos del Ecuador!',
    stylePrompt: 'Ofrece artesanías amablemente a los turistas',
    voice: 'Charon',
    pitch: 0.96,
    rate: 1.02,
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
  {
    id: 'chat_2',
    category: 'chat',
    text: '¡No me diga, veci! Y el domingo hay fanesca donde mi mami.',
    stylePrompt: 'Responde riendo en una conversación de acera, acento quiteño',
    voice: 'Kore',
    pitch: 1.08,
    rate: 1.04,
  },
  {
    id: 'chat_3',
    category: 'chat',
    text: '¡La Tri juega este jueves, de ley nos juntamos a ver el partido!',
    stylePrompt: 'Habla emocionado con un amigo en la esquina, acento ecuatoriano',
    voice: 'Puck',
    pitch: 1.0,
    rate: 1.06,
  },
  {
    id: 'chat_4',
    category: 'chat',
    text: 'En el Metro de Quito se llega rapidísimo de Quitumbe al Labrador.',
    stylePrompt: 'Comenta satisfecho mientras camina, acento quiteño',
    voice: 'Aoede',
    pitch: 1.06,
    rate: 1.02,
  },
  {
    id: 'chat_5',
    category: 'chat',
    text: '¿Viste ese carro tuneado que pasó volando por el Panecillo?',
    stylePrompt: 'Comenta sorprendido con otro peatón, acento ecuatoriano',
    voice: 'Orus',
    pitch: 0.94,
    rate: 1.06,
  },
  {
    id: 'chat_6',
    category: 'chat',
    text: 'Este feriado nos escapamos a Baños a tirarnos en el columpio.',
    stylePrompt: 'Habla ilusionado planeando un viaje, acento ecuatoriano',
    voice: 'Leda',
    pitch: 1.08,
    rate: 1.04,
  },
  {
    id: 'chat_7',
    category: 'chat',
    text: 'A mí con unas humitas y café pasado ya me arreglas el día.',
    stylePrompt: 'Habla con gusto sobre comida ecuatoriana',
    voice: 'Fenrir',
    pitch: 0.92,
    rate: 1.01,
  },
  {
    id: 'chat_8',
    category: 'chat',
    text: 'Qué bonito quedó el Centro Histórico con las luces prendidas.',
    stylePrompt: 'Admira la ciudad paseando tranquilo, acento quiteño',
    voice: 'Zephyr',
    pitch: 1.05,
    rate: 1.02,
  },
  {
    id: 'chat_9',
    category: 'chat',
    text: 'Oye, ¿escuchaste la banda de pueblo? ¡Se armó la fiesta en la plaza!',
    stylePrompt: 'Habla alegre escuchando música a lo lejos',
    voice: 'Puck',
    pitch: 1.02,
    rate: 1.06,
  },
  {
    id: 'chat_10',
    category: 'chat',
    text: 'El Trolebús viene llenito hoy, mejor espero el siguiente.',
    stylePrompt: 'Comenta resignado pero amable en la parada',
    voice: 'Kore',
    pitch: 1.06,
    rate: 1.03,
  },
  {
    id: 'chat_11',
    category: 'chat',
    text: 'Si vas a la Costa no te olvides de probar un buen ceviche de camarón.',
    stylePrompt: 'Da una recomendación amistosa, acento ecuatoriano',
    voice: 'Charon',
    pitch: 0.95,
    rate: 1.02,
  },
  {
    id: 'chat_12',
    category: 'chat',
    text: '¡Qué frío que baja del Pichincha en la noche, toca ponerse chompa!',
    stylePrompt: 'Comenta frotándose las manos, acento quiteño',
    voice: 'Aoede',
    pitch: 1.08,
    rate: 1.03,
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
  {
    id: 'driver_honk_3',
    category: 'driver',
    text: '¡Aprenda a manejar pues, mijo! ¡A la derecha!',
    stylePrompt: 'Grita molesto desde una camioneta, acento ecuatoriano',
    voice: 'Charon',
    pitch: 0.9,
    rate: 1.1,
  },
  {
    id: 'driver_honk_4',
    category: 'driver',
    text: '¡Pita, pita! ¡Paso que llevo encomienda urgente!',
    stylePrompt: 'Grita apurado desde una moto repartidora',
    voice: 'Puck',
    pitch: 1.02,
    rate: 1.12,
  },
  {
    id: 'driver_honk_5',
    category: 'driver',
    text: '¡Suave con el carro, vecino, que todavía lo estoy pagando!',
    stylePrompt: 'Reclama desde la ventana del auto, acento quiteño',
    voice: 'Kore',
    pitch: 1.08,
    rate: 1.1,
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
    id: 'chapa_alert_2',
    category: 'chapa',
    text: '¡Oríllese a la derecha y apague el motor ahora mismo!',
    stylePrompt: 'Ordena por megáfono policial con firmeza',
    voice: 'Charon',
    pitch: 0.88,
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
    id: 'chapa_chase_2',
    category: 'chapa',
    text: '¡Monten barricada en la avenida y manden el helicóptero!',
    stylePrompt: 'Ordena operativo policial de persecución por radio',
    voice: 'Fenrir',
    pitch: 0.86,
    rate: 1.08,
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
  {
    id: 'radio_news_4',
    category: 'radio',
    text: 'El Metro de Quito y el Trolebús operan con total normalidad hoy. ¡Gracias por sintonizar Carondelet FM!',
    stylePrompt: 'Habla amable como locutor informativo ecuatoriano',
    voice: 'Aoede',
    pitch: 1.04,
    rate: 1.03,
  },
  {
    id: 'coders_proximamente',
    category: 'praise',
    text: '¡Próximamente!',
    stylePrompt: 'Di con emoción misteriosa y sonriente como un equipo de programadores anunciando algo nuevo',
    voice: 'Puck',
    pitch: 1.02,
    rate: 0.96,
  },
];

const BY_ID = new Map<string, VoiceLineSpec>(VOICE_CATALOG.map((v) => [v.id, v]));
const SHUFFLE_BAGS = new Map<string, VoiceLineSpec[]>();
let lastPickedVoiceId = '';

export function getVoiceLineById(id: string): VoiceLineSpec | undefined {
  return BY_ID.get(id);
}

/**
 * Picks a voice line using a per-pool shuffle bag so EVERY clip in a category
 * plays once before any clip repeats, and never repeats the same clip back-to-back.
 */
export function pickVoiceLine(category: VoiceCategory, region?: WorldRegion): VoiceLineSpec {
  const key = `${category}:${region ?? 'any'}`;
  let bag = SHUFFLE_BAGS.get(key);
  if (!bag || bag.length === 0) {
    const regional = region
      ? VOICE_CATALOG.filter((v) => v.category === category && v.region === region)
      : [];
    const source =
      regional.length > 0
        ? regional
        : VOICE_CATALOG.filter((v) => v.category === category);
    if (source.length === 0) return VOICE_CATALOG[0];
    bag = source.slice();
    // Fisher-Yates shuffle
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = bag[i];
      bag[i] = bag[j];
      bag[j] = tmp;
    }
    // Avoid immediate repeat across bag boundaries
    if (bag.length > 1 && bag[bag.length - 1].id === lastPickedVoiceId) {
      const first = bag[0];
      bag[0] = bag[bag.length - 1];
      bag[bag.length - 1] = first;
    }
    SHUFFLE_BAGS.set(key, bag);
  }
  const chosen = bag.pop() ?? VOICE_CATALOG[0];
  lastPickedVoiceId = chosen.id;
  return chosen;
}
