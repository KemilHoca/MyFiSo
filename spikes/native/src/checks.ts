import { Asset } from 'expo-asset';
import { getRandomBytes } from 'expo-crypto';
import { File } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';
import { parseBuffer } from 'music-metadata';

import expected from '../../fixtures/sample-tr.expected.json';

export interface Check {
  name: string;
  pass: boolean;
  detail?: unknown;
}

const DB_NAME = 'spike-user-0190a1b2.db'; // named by immutable user id, never e-mail
const SECURE_KEY = 'myfiso.dek.user-0190a1b2';

// Hermes has no Web Crypto `crypto.getRandomValues` (first device run crashed on it);
// expo-crypto uses the platform CSPRNG (SecureRandom / SecRandomCopyBytes).
function randomHex(bytes: number): string {
  return Array.from(getRandomBytes(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

function containsAscii(haystack: Uint8Array, needle: string): boolean {
  const n = Array.from(needle, (ch) => ch.charCodeAt(0));
  outer: for (let i = 0; i <= haystack.length - n.length; i++) {
    for (let j = 0; j < n.length; j++) if (haystack[i + j] !== n[j]) continue outer;
    return true;
  }
  return false;
}

async function attempt(fn: () => Promise<unknown>): Promise<{ ok: boolean; error?: string }> {
  try {
    await fn();
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message.slice(0, 120) : String(error),
    };
  }
}

async function openWithKey(key: string | null): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  if (key !== null) await db.execAsync(`PRAGMA key = "x'${key}'"`);
  return db;
}

export async function runSqlCipherChecks(): Promise<Check[]> {
  const checks: Check[] = [];
  await attempt(() => SQLite.deleteDatabaseAsync(DB_NAME));
  await attempt(() => SecureStore.deleteItemAsync(SECURE_KEY));

  // Key lifecycle: 256-bit random DEK kept in Keystore/Keychain via SecureStore.
  const dek = randomHex(32);
  await SecureStore.setItemAsync(SECURE_KEY, dek);
  const storedDek = await SecureStore.getItemAsync(SECURE_KEY);
  checks.push({ name: 'SecureStore round-trips the DEK', pass: storedDek === dek });

  const db = await openWithKey(dek);
  const version = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version');
  checks.push({
    name: 'SQLCipher is compiled in (PRAGMA cipher_version)',
    pass: Boolean(version?.cipher_version),
    detail: version?.cipher_version ?? null,
  });

  await db.execAsync('CREATE TABLE songs (id TEXT PRIMARY KEY, title TEXT, search_norm TEXT)');
  const N = 5000;
  let t = Date.now();
  await db.withTransactionAsync(async () => {
    const stmt = await db.prepareAsync('INSERT INTO songs VALUES ($id, $title, $norm)');
    try {
      for (let i = 0; i < N; i++) {
        const title = i === 4242 ? expected.title : `Deneme Parçası ${i}`;
        await stmt.executeAsync({
          $id: `song-${i}`,
          $title: title,
          $norm: title.toLocaleLowerCase('tr'),
        });
      }
    } finally {
      await stmt.finalizeAsync();
    }
  });
  const insertMs = Date.now() - t;
  t = Date.now();
  const hit = await db.getFirstAsync<{ title: string }>(
    'SELECT title FROM songs WHERE search_norm LIKE ?',
    ['%şarkı başlığı%'],
  );
  const searchMs = Date.now() - t;
  checks.push({
    name: 'Turkish text round-trips through encrypted DB',
    pass: hit?.title === expected.title,
    detail: hit?.title,
  });
  const path = db.databasePath;
  await db.closeAsync();

  // Raw file must not be a plain SQLite file and must not contain plaintext.
  const raw = await new File(path.startsWith('file://') ? path : `file://${path}`).bytes();
  const header = String.fromCharCode(...raw.slice(0, 15));
  checks.push({
    name: 'DB file has no plain "SQLite format 3" header',
    pass: header !== 'SQLite format 3',
    detail: header.replace(/[^\x20-\x7e]/g, '.'),
  });
  // Byte search instead of TextDecoder, which Hermes may not provide.
  checks.push({
    name: 'DB file contains no plaintext titles',
    pass: !containsAscii(raw, 'Deneme'),
    detail: { fileBytes: raw.length },
  });

  const noKey = await attempt(async () => {
    const d = await openWithKey(null);
    try {
      await d.getFirstAsync('SELECT count(*) FROM songs');
    } finally {
      await d.closeAsync();
    }
  });
  checks.push({ name: 'Opening without the key fails', pass: !noKey.ok, detail: noKey.error });

  const wrongKey = await attempt(async () => {
    const d = await openWithKey(randomHex(32));
    try {
      await d.getFirstAsync('SELECT count(*) FROM songs');
    } finally {
      await d.closeAsync();
    }
  });
  checks.push({
    name: 'Opening with a wrong key fails',
    pass: !wrongKey.ok,
    detail: wrongKey.error,
  });

  // "Logout" keeps data + key; "re-login" reopens with the stored key.
  const reopened = await openWithKey((await SecureStore.getItemAsync(SECURE_KEY)) ?? '');
  const count = await reopened.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM songs');
  await reopened.closeAsync();
  checks.push({
    name: 'Re-open with stored key after "logout"',
    pass: count?.n === N,
    detail: count?.n,
  });

  checks.push({
    name: 'Timings (ms, informational)',
    pass: true,
    detail: { insert5000: insertMs, likeSearch: searchMs },
  });

  await attempt(() => SQLite.deleteDatabaseAsync(DB_NAME));
  await attempt(() => SecureStore.deleteItemAsync(SECURE_KEY));
  return checks;
}

export async function runId3Checks(): Promise<Check[]> {
  const asset = Asset.fromModule(require('../../fixtures/sample-tr.mp3') as number);
  await asset.downloadAsync();
  const bytes = await new File(asset.localUri ?? asset.uri).bytes();

  const t = Date.now();
  const meta = await parseBuffer(bytes, { mimeType: 'audio/mpeg', size: bytes.length });
  const ms = Date.now() - t;
  const lyrics = meta.common.lyrics?.[0];
  const lyricsText = typeof lyrics === 'string' ? lyrics : lyrics?.text;

  return [
    {
      name: 'ID3 title (Turkish chars)',
      pass: meta.common.title === expected.title,
      detail: meta.common.title,
    },
    {
      name: 'ID3 artist',
      pass: meta.common.artist === expected.artist,
      detail: meta.common.artist,
    },
    { name: 'ID3 album', pass: meta.common.album === expected.album, detail: meta.common.album },
    {
      name: 'ID3 embedded cover',
      pass: meta.common.picture?.[0]?.format === 'image/png',
      detail: meta.common.picture?.[0]?.data.length ?? null,
    },
    { name: 'ID3 lyrics (USLT)', pass: lyricsText === expected.lyrics, detail: lyricsText },
    {
      name: 'Duration',
      pass: Math.abs((meta.format.duration ?? 0) - expected.approxDurationSeconds) < 0.2,
      detail: meta.format.duration,
    },
    { name: 'parse time (ms, informational)', pass: true, detail: ms },
  ];
}
