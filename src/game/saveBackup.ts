import { Preferences } from '@capacitor/preferences';
import { isNativePlatform } from './native';
import { SAVE_STORAGE_KEY } from './rules';

/**
 * Respaldo de la partida en el almacenamiento nativo de Android.
 * El juego sigue leyendo `localStorage`; Android puede vaciar el almacenamiento del
 * WebView, así que cada guardado se copia a Preferences y se recupera al arrancar.
 */
export function backupSave(json: string): void {
  if (!isNativePlatform()) return;
  void Preferences.set({ key: SAVE_STORAGE_KEY, value: json }).catch(() => {});
}

/** Antes de montar el juego: si falta la partida local, la recupera del respaldo. */
export async function restoreSaveBackup(): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    if (window.localStorage.getItem(SAVE_STORAGE_KEY)) return;
    const { value } = await Preferences.get({ key: SAVE_STORAGE_KEY });
    if (value) window.localStorage.setItem(SAVE_STORAGE_KEY, value);
  } catch {
    // Sin respaldo disponible: se empieza con la partida por defecto
  }
}
