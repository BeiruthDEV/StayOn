import type { SecureRead } from './keyProvider';

// O perfil é local. A chave fica separada dos registros do localStorage.
// IndexedDB não equivale ao Keystore e scripts desta origem podem acessar os dados.
export const secureKeys = { session: 'stayon.session', dataKey: 'stayon.datakey' } as const;
export type SecureKey = (typeof secureKeys)[keyof typeof secureKeys];

async function access<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('stayon-vault', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('keys');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Banco ocupado'));
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('keys', mode);
      const request = operation(tx.objectStore('keys'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function readSecure(key: SecureKey): Promise<string | null> {
  return (await access('readonly', (store) => store.get(key))) ?? null;
}

export async function readSecureStrict(key: SecureKey): Promise<SecureRead> {
  try {
    return { ok: true, value: await readSecure(key) };
  } catch {
    return { ok: false };
  }
}

export async function writeSecure(key: SecureKey, value: string): Promise<boolean> {
  // add evita que outra aba substitua uma chave criada simultaneamente.
  await access('readwrite', (store) => store.add(value, key));
  return (await readSecure(key)) === value;
}

export async function removeSecure(key: SecureKey) {
  await access('readwrite', (store) => store.delete(key));
  if ((await readSecure(key)) !== null) throw new Error('Falha ao apagar');
}
