import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { type Check, runId3Checks, runSqlCipherChecks } from './src/checks';

type Section = { title: string; checks: Check[]; error?: string };

async function runSection(title: string, fn: () => Promise<Check[]>): Promise<Section> {
  try {
    return { title, checks: await fn() };
  } catch (error) {
    return {
      title,
      checks: [],
      error: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
    };
  }
}

export default function App() {
  const [sections, setSections] = useState<Section[] | null>(null);

  useEffect(() => {
    void (async () => {
      const sqlcipher = await runSection('SQLCipher + SecureStore', runSqlCipherChecks);
      const id3 = await runSection('MP3 ID3 (music-metadata)', runId3Checks);
      setSections([sqlcipher, id3]);
    })();
  }, []);

  const all = sections?.flatMap((s) => s.checks) ?? [];
  const crashed = sections?.some((s) => s.error) ?? false;
  const passed = all.filter((c) => c.pass).length;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>MyFiSo v0.0.1 native spike</Text>
      <Text style={styles.meta}>
        {Platform.OS} {String(Platform.Version)} ·{' '}
        {sections
          ? `${passed}/${all.length} passed${crashed ? ' · SECTION CRASHED' : ''}`
          : 'running…'}
      </Text>
      {sections?.map((section) => (
        <View key={section.title} style={styles.section}>
          <Text style={styles.sectionTitle}>{section.title}</Text>
          {section.error && <Text style={styles.fail}>CRASH — {section.error}</Text>}
          {section.checks.map((c) => (
            <Text key={c.name} style={c.pass ? styles.pass : styles.fail}>
              {c.pass ? 'PASS' : 'FAIL'} — {c.name}
              {c.detail !== undefined ? `\n   ${JSON.stringify(c.detail)}` : ''}
            </Text>
          ))}
        </View>
      ))}
      <StatusBar style="dark" />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingTop: 60, backgroundColor: '#F2F6F5', gap: 8 },
  title: { fontSize: 22, fontWeight: '700', color: '#252D32' },
  meta: { fontSize: 14, color: '#4F5B61' },
  section: { marginTop: 16, gap: 6 },
  sectionTitle: { fontSize: 17, fontWeight: '600', color: '#252D32' },
  pass: { color: '#1E8C7D', fontSize: 13 },
  fail: { color: '#B3261E', fontSize: 13 },
});
