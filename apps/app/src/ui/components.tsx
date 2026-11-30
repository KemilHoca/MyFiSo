import { Link, type Href } from 'expo-router';
import { type ReactNode, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { radius, spacing, typography } from '@/theme/tokens';
import { useThemeColors } from '@/theme/use-theme-colors';

export function Screen({ title, children }: { title?: string; children: ReactNode }) {
  const palette = useThemeColors();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.content}>
            {title ? (
              <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>
                {title}
              </Text>
            ) : null}
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string | undefined;
}

export function TextField({ label, error, secureTextEntry, ...input }: TextFieldProps) {
  const palette = useThemeColors();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
      <TextInput
        {...input}
        secureTextEntry={secureTextEntry}
        accessibilityLabel={label}
        accessibilityHint={error}
        placeholderTextColor={palette.textSecondary}
        onFocus={(event) => {
          setFocused(true);
          input.onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          input.onBlur?.(event);
        }}
        style={[
          styles.input,
          {
            color: palette.text,
            backgroundColor: palette.surface,
            borderColor: error ? palette.danger : focused ? palette.accent : palette.border,
          },
        ]}
      />
      {error ? (
        <Text accessibilityLiveRegion="polite" style={[styles.caption, { color: palette.danger }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  loading?: boolean;
  disabled?: boolean;
}

export function Button({ label, onPress, variant = 'primary', loading, disabled }: ButtonProps) {
  const palette = useThemeColors();
  const primary = variant === 'primary';
  const inactive = disabled === true || loading === true;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading === true }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { borderColor: palette.accent, opacity: inactive ? 0.6 : pressed ? 0.85 : 1 },
        primary && { backgroundColor: palette.accent },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={primary ? palette.accentContrast : palette.accent} />
      ) : (
        <Text
          style={[styles.buttonText, { color: primary ? palette.accentContrast : palette.text }]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function Message({ tone, children }: { tone: 'error' | 'info'; children: ReactNode }) {
  const palette = useThemeColors();
  const color = tone === 'error' ? palette.danger : palette.accent;
  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : 'summary'}
      accessibilityLiveRegion="polite"
      style={[styles.message, { borderColor: color, backgroundColor: palette.surface }]}
    >
      <Text style={[styles.body, { color: palette.text }]}>{children}</Text>
    </View>
  );
}

export function TextLink({ href, label }: { href: Href; label: string }) {
  const palette = useThemeColors();
  return (
    <Link href={href} accessibilityRole="link" style={[styles.link, { color: palette.accent }]}>
      {label}
    </Link>
  );
}

export function Paragraph({ children, muted }: { children: ReactNode; muted?: boolean }) {
  const palette = useThemeColors();
  return (
    <Text style={[styles.body, { color: muted ? palette.textSecondary : palette.text }]}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: spacing.lg },
  content: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: spacing.md },
  title: { ...typography.title, marginBottom: spacing.sm },
  field: { gap: spacing.xs },
  label: { ...typography.body, fontWeight: '600' },
  input: {
    ...typography.body,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 48,
  },
  caption: { ...typography.caption },
  body: { ...typography.body },
  button: {
    borderWidth: 1,
    borderRadius: radius.md,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { ...typography.body, fontWeight: '600' },
  message: { borderWidth: 1, borderRadius: radius.sm, padding: spacing.md },
  link: { ...typography.body, fontWeight: '600', paddingVertical: spacing.xs },
});
