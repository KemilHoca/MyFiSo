import encodeQR from '@paulmillr/qr';
import { useMemo } from 'react';
import { View } from 'react-native';

const BORDER_MODULES = 2;

/**
 * QR code drawn with plain views, so it works on web, Android and iOS without a native
 * module or an image. Always dark on white: scanners need the contrast in dark mode too.
 */
export function QrCode({ value, size, label }: { value: string; size: number; label: string }) {
  const matrix = useMemo(
    () => encodeQR(value, 'raw', { ecc: 'medium', border: BORDER_MODULES }),
    [value],
  );
  const cell = size / matrix.length;

  // One view per horizontal run of dark modules keeps the view count low.
  const runs = useMemo(() => {
    const result: { row: number; start: number; length: number }[] = [];
    matrix.forEach((cells, row) => {
      let start = -1;
      cells.forEach((dark, column) => {
        if (dark && start === -1) start = column;
        if ((!dark || column === cells.length - 1) && start !== -1) {
          const end = dark ? column + 1 : column;
          result.push({ row, start, length: end - start });
          start = -1;
        }
      });
    });
    return result;
  }, [matrix]);

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={{ width: size, height: size, backgroundColor: '#FFFFFF', alignSelf: 'center' }}
    >
      {runs.map(({ row, start, length }) => (
        <View
          key={`${String(row)}-${String(start)}`}
          style={{
            position: 'absolute',
            top: row * cell,
            left: start * cell,
            width: length * cell + 0.5,
            height: cell + 0.5,
            backgroundColor: '#000000',
          }}
        />
      ))}
    </View>
  );
}
