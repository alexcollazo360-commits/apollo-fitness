import * as ExpoCrypto from 'expo-crypto';
import { Platform } from 'react-native';

// Supabase requires secure random bytes and SHA-256 for its PKCE verifier.
// React Native runtimes may not provide the complete browser WebCrypto API.
export function ensurePkceCrypto() {
  if (Platform.OS !== 'web') {
    type PkceCrypto = {
      getRandomValues?: (array: Uint32Array | Uint8Array) => Uint32Array | Uint8Array;
      subtle?: { digest?: (algorithm: string, input: Uint8Array) => Promise<ArrayBuffer> };
    };
    const scope = globalThis as unknown as { crypto?: PkceCrypto };
    if (!scope.crypto) Object.defineProperty(scope, 'crypto', { value: {}, configurable: true });
    const crypto = scope.crypto!;
    if (typeof crypto.getRandomValues !== 'function') {
      Object.defineProperty(crypto, 'getRandomValues', {
        value: (array: Uint32Array | Uint8Array) => ExpoCrypto.getRandomValues(array),
        configurable: true,
      });
    }
    if (!crypto.subtle) Object.defineProperty(crypto, 'subtle', { value: {}, configurable: true });
    if (typeof crypto.subtle?.digest !== 'function') {
      Object.defineProperty(crypto.subtle!, 'digest', {
        value: async (algorithm: string, input: Uint8Array) => {
          if (algorithm !== 'SHA-256') throw new Error('Unsupported digest algorithm.');
          return ExpoCrypto.digest(ExpoCrypto.CryptoDigestAlgorithm.SHA256, new Uint8Array(input));
        },
        configurable: true,
      });
    }
  }

  if (typeof globalThis.crypto?.getRandomValues !== 'function' ||
      typeof globalThis.crypto?.subtle?.digest !== 'function' ||
      typeof TextEncoder === 'undefined' || typeof btoa === 'undefined') {
    throw new Error('Secure sign-in requires an updated app build or a secure browser.');
  }
}
