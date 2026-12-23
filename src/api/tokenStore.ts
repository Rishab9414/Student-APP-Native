import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'gyantutor_access_token';
const CAMPUS_KEY = 'gyantutor_campus_id';

let memoryToken: string | null = null;
let memoryCampusId: string | null = null;

export const tokenStore = {
  async setAuthTokens(token: string, campusId?: number | string | null) {
    memoryToken = token;
    memoryCampusId = campusId != null ? String(campusId) : null;
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(TOKEN_KEY, token);
          if (memoryCampusId) {
            window.localStorage.setItem(CAMPUS_KEY, memoryCampusId);
          } else {
            window.localStorage.removeItem(CAMPUS_KEY);
          }
        }
      } catch {
        // Ignore storage errors
      }
      return;
    }
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    if (memoryCampusId) {
      await SecureStore.setItemAsync(CAMPUS_KEY, memoryCampusId);
    }
  },

  async getAccessToken(): Promise<string | null> {
    if (memoryToken) return memoryToken;
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          memoryToken = window.localStorage.getItem(TOKEN_KEY);
        }
      } catch {
        // Ignore
      }
      return memoryToken;
    }
    memoryToken = await SecureStore.getItemAsync(TOKEN_KEY);
    return memoryToken;
  },

  async getCampusId(): Promise<string | null> {
    if (memoryCampusId) return memoryCampusId;
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          memoryCampusId = window.localStorage.getItem(CAMPUS_KEY);
        }
      } catch {
        // Ignore
      }
      return memoryCampusId;
    }
    memoryCampusId = await SecureStore.getItemAsync(CAMPUS_KEY);
    return memoryCampusId;
  },

  async clear() {
    memoryToken = null;
    memoryCampusId = null;
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.removeItem(TOKEN_KEY);
          window.localStorage.removeItem(CAMPUS_KEY);
        }
      } catch {
        // Ignore
      }
      return;
    }
    await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
    await SecureStore.deleteItemAsync(CAMPUS_KEY).catch(() => {});
  },
};
