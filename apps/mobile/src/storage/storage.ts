import AsyncStorage from '@react-native-async-storage/async-storage';
import { getRandomBytes } from 'expo-crypto';

import { clearCache } from './cache';
import { createEncryptedStore } from './encryptedStore';
import { createKeyProvider } from './keyProvider';
import { allStorageKeys, type StorageKey } from './keys';
import { readSecureStrict, removeSecure, secureKeys, writeSecure } from './secure';

import { todayIso } from '../domain/clock';
import { defaultPreferences, type Preferences } from '../domain/preferences';
import { parseSession } from '../domain/userSession';
import { isEncrypted } from './crypto';
import { migrate, validateStored } from './migrate';
import { createWriteQueue } from './writeQueue';

const dataKeys = createKeyProvider({
  read: async () => {
    const key = await readSecureStrict(secureKeys.dataKey);
    if (key.ok && key.value === null) {
      const rows = await AsyncStorage.multiGet([...allStorageKeys]);
      if (rows.some(([, value]) => value !== null && isEncrypted(value))) return { ok: false };
    }
    return key;
  },
  write: (value) => writeSecure(secureKeys.dataKey, value),
  random: getRandomBytes,
});

const store = createEncryptedStore({
  io: {
    get: (key) => AsyncStorage.getItem(key),
    set: (key, value) => AsyncStorage.setItem(key, value),
    remove: (key) => AsyncStorage.removeItem(key),
  },
  keys: dataKeys,
  random: getRandomBytes,
});

/** Apaga tudo do aparelho. Não depende de os dados terem sido abertos. */
export async function wipeStorage() {
  await clearCache();
  await AsyncStorage.multiRemove([...allStorageKeys]);
  const remaining = await AsyncStorage.multiGet([...allStorageKeys]);
  if (remaining.some(([, value]) => value !== null)) throw new Error('Remoção incompleta');
  await removeSecure(secureKeys.session);
  await removeSecure(secureKeys.dataKey);
  dataKeys.reset();
}

export async function openStorage(onError: () => void) {
  if (!(await dataKeys.get())) throw new Error('Cofre indisponível');
  const memory = new Map<StorageKey, unknown>();
  const today = todayIso();
  for (const key of allStorageKeys) {
    const old = await store.readValue(key, (value) => validateStored(key, value));
    if (old === undefined) continue;
    const value = migrate(key, old, today);
    if (old !== value) await store.writeValue(key, value);
    memory.set(key, value);
  }

  // Consolida o antigo nome de entrada no perfil, sem substituir um nome já escolhido.
  const session = await readSecureStrict(secureKeys.session);
  if (!session.ok) throw new Error('Perfil indisponível');
  if (session.value !== null) {
    const profile = (memory.get('stayon:preferences') as Preferences | undefined) ?? defaultPreferences;
    const legacy = parseSession(JSON.parse(session.value));
    if (!profile.name && legacy) {
      const updated = { ...profile, name: legacy.name };
      await store.writeValue('stayon:preferences', updated);
      memory.set('stayon:preferences', updated);
    }
    await removeSecure(secureKeys.session);
  }

  const queue = createWriteQueue(onError);
  return {
    memory,
    save(key: StorageKey, value: unknown) {
      memory.set(key, value);
      queue.enqueue(() => store.writeValue(key, value));
    },
    retry: queue.retry,
    async clear() {
      await queue.stop();
      await wipeStorage();
      memory.clear();
    },
  };
}

export type LocalStorage = Awaited<ReturnType<typeof openStorage>>;
