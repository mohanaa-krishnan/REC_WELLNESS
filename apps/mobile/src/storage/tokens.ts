import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const ACCESS_KEY = 'rec_access_token';
const REFRESH_KEY = 'rec_refresh_token';

export interface StoredTokens {
  accessToken: string;
  refreshToken: string;
}

interface WebStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getWebStorage(): WebStorageLike | null {
  const g = globalThis as unknown as { sessionStorage?: WebStorageLike };
  return g.sessionStorage ?? null;
}

export async function saveTokens(tokens: StoredTokens): Promise<void> {
  if (Platform.OS === 'web') {
    const store = getWebStorage();
    store?.setItem(ACCESS_KEY, tokens.accessToken);
    store?.setItem(REFRESH_KEY, tokens.refreshToken);
    return;
  }
  await SecureStore.setItemAsync(ACCESS_KEY, tokens.accessToken);
  await SecureStore.setItemAsync(REFRESH_KEY, tokens.refreshToken);
}

export async function loadTokens(): Promise<StoredTokens | null> {
  if (Platform.OS === 'web') {
    const store = getWebStorage();
    const accessToken = store?.getItem(ACCESS_KEY) ?? null;
    const refreshToken = store?.getItem(REFRESH_KEY) ?? null;
    if (!accessToken || !refreshToken) {
      return null;
    }
    return { accessToken, refreshToken };
  }
  const [accessToken, refreshToken] = await Promise.all([
    SecureStore.getItemAsync(ACCESS_KEY),
    SecureStore.getItemAsync(REFRESH_KEY),
  ]);
  if (!accessToken || !refreshToken) {
    return null;
  }
  return { accessToken, refreshToken };
}

export async function clearTokens(): Promise<void> {
  if (Platform.OS === 'web') {
    const store = getWebStorage();
    store?.removeItem(ACCESS_KEY);
    store?.removeItem(REFRESH_KEY);
    return;
  }
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_KEY),
    SecureStore.deleteItemAsync(REFRESH_KEY),
  ]);
}
