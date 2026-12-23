import { decryptText, encryptText, isEncrypted, type RandomBytes } from './crypto';
import type { KeyProvider } from './keyProvider';

export type StoreIO = {
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string) => Promise<void>;
  remove: (key: string) => Promise<void>;
};

type Deps = { io: StoreIO; keys: KeyProvider; random: RandomBytes };

// Ausência é diferente de falha. Nunca descartar um original ilegível.
export function createEncryptedStore({ io, keys, random }: Deps) {
  async function requireKey() {
    const key = await keys.get();
    if (!key) throw new Error('Chave local indisponível');
    return key;
  }

  async function writeValue<T>(storageKey: string, value: T): Promise<void> {
    const key = await requireKey();
    const plain = JSON.stringify(value);
    const sealed = encryptText(plain, key, storageKey, random);
    await io.set(storageKey, sealed);
  }

  async function readValue<T>(storageKey: string, validate?: (data: unknown) => void): Promise<T | undefined> {
    const stored = await io.get(storageKey);
    if (stored === null) return undefined;
    const key = await requireKey();
    const legacy = !isEncrypted(stored);
    const plain = legacy ? stored : decryptText(stored, key, storageKey);
    if (plain === null) throw new Error('Não foi possível ler os dados locais');
    const value = JSON.parse(plain) as T;
    validate?.(value);
    if (legacy) {
      const sealed = encryptText(plain, key, storageKey, random);
      if (decryptText(sealed, key, storageKey) !== plain) throw new Error('Falha na migração');
      await io.set(storageKey, sealed);
    }
    return value;
  }

  return { readValue, writeValue };
}
