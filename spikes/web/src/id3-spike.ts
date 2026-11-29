import { parseBlob, parseBuffer } from 'music-metadata';
import expected from '../../fixtures/sample-tr.expected.json';
import sampleUrl from '../../fixtures/sample-tr.mp3?url';

export interface Check {
  name: string;
  pass: boolean;
  detail?: unknown;
}

export async function runId3Spike(): Promise<Check[]> {
  const bytes = new Uint8Array(await (await fetch(sampleUrl)).arrayBuffer());
  const checks: Check[] = [];

  // 1) parseBuffer: what native would use after reading the file into memory.
  const t0 = performance.now();
  const fromBuffer = await parseBuffer(bytes, { mimeType: 'audio/mpeg', size: bytes.length });
  const bufferMs = performance.now() - t0;

  // 2) parseBlob: what the web file picker (File objects) would use.
  const file = new File([bytes], 'sample-tr.mp3', { type: 'audio/mpeg' });
  const fromBlob = await parseBlob(file);

  for (const [label, meta] of [
    ['parseBuffer', fromBuffer],
    ['parseBlob', fromBlob],
  ] as const) {
    const common = meta.common;
    const lyrics = common.lyrics?.[0];
    const lyricsText = typeof lyrics === 'string' ? lyrics : lyrics?.text;
    const duration = meta.format.duration ?? 0;
    checks.push(
      {
        name: `${label}: title (Turkish chars)`,
        pass: common.title === expected.title,
        detail: common.title,
      },
      { name: `${label}: artist`, pass: common.artist === expected.artist, detail: common.artist },
      { name: `${label}: album`, pass: common.album === expected.album, detail: common.album },
      {
        name: `${label}: embedded cover`,
        pass:
          common.picture?.[0]?.format === 'image/png' && (common.picture[0].data.length ?? 0) > 0,
        detail: common.picture?.[0]
          ? { format: common.picture[0].format, bytes: common.picture[0].data.length }
          : null,
      },
      { name: `${label}: lyrics (USLT)`, pass: lyricsText === expected.lyrics, detail: lyricsText },
      {
        name: `${label}: duration ≈ ${expected.approxDurationSeconds.toFixed(2)} s`,
        pass: Math.abs(duration - expected.approxDurationSeconds) < 0.2,
        detail: duration,
      },
      {
        name: `${label}: bit depth not invented (PRD §8.2)`,
        pass: meta.format.bitsPerSample === undefined,
        detail: meta.format.bitsPerSample ?? null,
      },
    );
  }
  checks.push({
    name: 'parseBuffer time (ms, informational)',
    pass: true,
    detail: Math.round(bufferMs),
  });
  return checks;
}
