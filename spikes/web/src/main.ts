import { runCryptoStoreSpike } from './crypto-store-spike';
import { type Check, runId3Spike } from './id3-spike';

declare global {
  interface Window {
    __spikeResults?: { id3: Check[]; cryptoStore: Check[]; userAgent: string; error?: string };
  }
}

const status = document.getElementById('status')!;
const summary = document.getElementById('summary')!;
const results = document.getElementById('results')!;

try {
  const id3 = await runId3Spike();
  const cryptoStore = await runCryptoStoreSpike();
  window.__spikeResults = { id3, cryptoStore, userAgent: navigator.userAgent };
  const all = [...id3, ...cryptoStore];
  for (const c of all) {
    const li = document.createElement('li');
    li.className = c.pass ? 'pass' : 'fail';
    li.textContent = `${c.pass ? 'PASS' : 'FAIL'} — ${c.name}`;
    summary.append(li);
  }
  status.textContent = `${all.filter((c) => c.pass).length}/${all.length} checks passed`;
  results.textContent = JSON.stringify(window.__spikeResults, null, 2);
} catch (error) {
  status.textContent = `Spike crashed: ${String(error)}`;
  window.__spikeResults = {
    id3: [],
    cryptoStore: [],
    userAgent: navigator.userAgent,
    error: String(error),
  };
}
