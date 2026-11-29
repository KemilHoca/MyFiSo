// Spike for D5/D6: per-account IndexedDB stores with per-record AES-GCM encryption.
// The data key (DEK) is wrapped with a key-encryption key (KEK) derived from the account password
// (PBKDF2; WebCrypto has no Argon2). Locking = dropping the unwrapped DEK from memory.
import type { Check } from './id3-spike';

const PBKDF2_ITERATIONS = 600_000; // OWASP 2023 recommendation for PBKDF2-HMAC-SHA256
const enc = new TextEncoder();
const dec = new TextDecoder();
type Bytes = Uint8Array<ArrayBuffer>;

function openDb(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('records');
      req.result.createObjectStore('meta');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx<T>(
  db: IDBDatabase,
  store: string,
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(store, mode).objectStore(store));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function putAll(db: IDBDatabase, store: string, entries: [string, unknown][]): Promise<void> {
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, 'readwrite');
    const s = t.objectStore(store);
    for (const [k, v] of entries) s.put(v, k);
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
  });
}

async function deriveKek(password: string, salt: Bytes): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS },
    base,
    { name: 'AES-KW', length: 256 },
    false,
    ['wrapKey', 'unwrapKey'],
  );
}

/** Creates a vault: random DEK, wrapped by a password-derived KEK. Returns the unlocked DEK. */
async function createVault(db: IDBDatabase, password: string): Promise<CryptoKey> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const dek = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, [
    'encrypt',
    'decrypt',
  ]);
  const wrapped = await crypto.subtle.wrapKey(
    'raw',
    dek,
    await deriveKek(password, salt),
    'AES-KW',
  );
  await putAll(db, 'meta', [['vault', { salt, wrapped: new Uint8Array(wrapped) }]]);
  return unlockVault(db, password); // re-import as non-extractable
}

async function unlockVault(db: IDBDatabase, password: string): Promise<CryptoKey> {
  const vault = await tx<{ salt: Bytes; wrapped: Bytes }>(db, 'meta', 'readonly', (s) =>
    s.get('vault'),
  );
  return crypto.subtle.unwrapKey(
    'raw',
    vault.wrapped,
    await deriveKek(password, vault.salt),
    'AES-KW',
    'AES-GCM',
    false,
    ['encrypt', 'decrypt'],
  );
}

async function encryptRecord(dek: CryptoKey, value: unknown): Promise<{ iv: Bytes; data: Bytes }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    dek,
    enc.encode(JSON.stringify(value)),
  );
  return { iv, data: new Uint8Array(data) };
}

async function decryptRecord(dek: CryptoKey, rec: { iv: Bytes; data: Bytes }): Promise<unknown> {
  return JSON.parse(
    dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: rec.iv }, dek, rec.data)),
  );
}

/** Same rule the product will share via packages/domain: Turkish-aware, accent-insensitive. */
function normalize(text: string): string {
  return text
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function runCryptoStoreSpike(): Promise<Check[]> {
  const checks: Check[] = [];
  const userA = 'myfiso-spike-user-0190a1b2'; // DB names use the immutable user id, never e-mail
  const userB = 'myfiso-spike-user-0190c3d4';
  for (const name of [userA, userB]) indexedDB.deleteDatabase(name);

  const dbA = await openDb(userA);
  const dbB = await openDb(userB);

  let t = performance.now();
  const dekA = await createVault(dbA, 'correct horse battery staple');
  const kdfMs = performance.now() - t;
  const dekB = await createVault(dbB, 'another password');

  // Write 5,000 fictional song records for user A.
  const N = 5000;
  const songs = Array.from({ length: N }, (_, i) => ({
    id: `song-${i}`,
    title: i === 4242 ? 'Şarkı Başlığı – İlk Deneme' : `Deneme Parçası ${i}`,
    artist: i % 2 ? 'Örnek Sanatçı' : 'Example Artist',
    lyrics: 'Çiçekler açtı',
  }));
  t = performance.now();
  const encrypted = await Promise.all(
    songs.map(async (s) => [s.id, await encryptRecord(dekA, s)] as [string, unknown]),
  );
  await putAll(dbA, 'records', encrypted);
  const writeMs = performance.now() - t;

  // Raw storage must not contain plaintext.
  const raw = await tx<{ iv: Bytes; data: Bytes }>(dbA, 'records', 'readonly', (s) =>
    s.get('song-4242'),
  );
  const rawText = dec.decode(raw.data);
  checks.push({
    name: 'IndexedDB holds ciphertext only (no plaintext title)',
    pass: !rawText.includes('Şarkı') && !rawText.includes('Deneme'),
  });

  // DEK cannot be exported.
  let exportBlocked = false;
  try {
    await crypto.subtle.exportKey('raw', dekA);
  } catch {
    exportBlocked = true;
  }
  checks.push({ name: 'Unlocked DEK is non-extractable', pass: exportBlocked });

  // Account isolation: B's key cannot decrypt A's records.
  let crossDecryptBlocked = false;
  try {
    await decryptRecord(dekB, raw);
  } catch {
    crossDecryptBlocked = true;
  }
  checks.push({
    name: "Account B's key cannot decrypt account A's records",
    pass: crossDecryptBlocked,
  });

  // Lock + unlock: wrong password fails, correct password restores access.
  let wrongPasswordBlocked = false;
  try {
    await unlockVault(dbA, 'wrong password');
  } catch {
    wrongPasswordBlocked = true;
  }
  checks.push({
    name: 'Wrong password cannot unlock the vault (offline unlock, D6-B)',
    pass: wrongPasswordBlocked,
  });
  const relocked = await unlockVault(dbA, 'correct horse battery staple');
  const roundTrip = (await decryptRecord(relocked, raw)) as { title: string };
  checks.push({
    name: 'Correct password unlocks and decrypts',
    pass: roundTrip.title === 'Şarkı Başlığı – İlk Deneme',
  });

  // Read all, decrypt and build an in-memory search index; search with Turkish normalization.
  t = performance.now();
  const all = await tx<{ iv: Bytes; data: Bytes }[]>(dbA, 'records', 'readonly', (s) => s.getAll());
  const decrypted = (await Promise.all(all.map((r) => decryptRecord(relocked, r)))) as typeof songs;
  const index = decrypted.map((s) => ({ id: s.id, key: normalize(`${s.title} ${s.artist}`) }));
  const loadMs = performance.now() - t;
  t = performance.now();
  const hits = index.filter((e) => e.key.includes(normalize('sarki baslig')));
  const searchMs = performance.now() - t;
  checks.push({
    name: '"sarki baslig" finds "Şarkı Başlığı" (Turkish normalization)',
    pass: hits.length === 1 && hits[0]?.id === 'song-4242',
  });

  checks.push({
    name: 'Timings (ms, informational)',
    pass: true,
    detail: {
      pbkdf2_600k: Math.round(kdfMs),
      encryptAndWrite5000: Math.round(writeMs),
      readDecryptIndex5000: Math.round(loadMs),
      search5000: Number(searchMs.toFixed(2)),
    },
  });

  dbA.close();
  dbB.close();
  for (const name of [userA, userB]) indexedDB.deleteDatabase(name);
  return checks;
}
