import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const REFRESH_TOKEN_KEY = 'myfiso.refreshToken';

/**
 * Native only (ADR-0007): the refresh token lives in the OS keystore via SecureStore.
 * Web sessions use HttpOnly cookies, so nothing is stored in JavaScript-readable storage.
 */
export const tokenStore = {
  async getRefreshToken(): Promise<string | null> {
    if (Platform.OS === 'web') return null;
    return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
  },
  async setRefreshToken(token: string): Promise<void> {
    if (Platform.OS === 'web') return;
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
  },
  async clear(): Promise<void> {
    if (Platform.OS === 'web') return;
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
  },
};
