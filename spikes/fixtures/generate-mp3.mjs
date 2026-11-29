// Generates a synthetic MP3 (silent MPEG-1 Layer III frames) with ID3v2.3 tags that use Turkish
// characters, an embedded cover (APIC) and unsynchronised lyrics (USLT). All content is fictional.
import { writeFileSync } from 'node:fs';
import NodeID3 from 'node-id3';

const FRAME_COUNT = 200; // 200 × 1152 samples / 44100 Hz ≈ 5.22 s
const FRAME_LENGTH = 417; // 144 × 128000 / 44100, no padding
const header = Buffer.from([0xff, 0xfb, 0x90, 0x00]); // MPEG-1, Layer III, 128 kbps, 44.1 kHz, stereo

const frame = Buffer.alloc(FRAME_LENGTH);
header.copy(frame, 0);
const audio = Buffer.concat(Array.from({ length: FRAME_COUNT }, () => frame));

// 1×1 turquoise PNG (#35C6B2).
const cover = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR42mM03XYMAAMTAbo6m6jbAAAAAElFTkSuQmCC',
  'base64',
);

export const expected = {
  title: 'Şarkı Başlığı – İlk Deneme',
  artist: 'Örnek Sanatçı',
  album: 'Gündüz Albümü',
  lyrics: 'Çiçekler açtı ğüşıöç\nİkinci satır',
  approxDurationSeconds: (FRAME_COUNT * 1152) / 44100,
};

const tagged = NodeID3.write(
  {
    title: expected.title,
    artist: expected.artist,
    album: expected.album,
    image: {
      mime: 'image/png',
      type: { id: 3, name: 'front cover' },
      description: 'Kapak',
      imageBuffer: cover,
    },
    unsynchronisedLyrics: { language: 'tur', text: expected.lyrics },
  },
  audio,
);

if (!(tagged instanceof Buffer)) throw new Error('node-id3 did not return a buffer');
writeFileSync(new URL('./sample-tr.mp3', import.meta.url), tagged);
writeFileSync(
  new URL('./sample-tr.expected.json', import.meta.url),
  JSON.stringify(expected, null, 2) + '\n',
);
console.log(`sample-tr.mp3 written (${tagged.length} bytes)`);
