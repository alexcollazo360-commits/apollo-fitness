import * as AppleAuthentication from 'expo-apple-authentication';
export function appleDeletionAvailable() { return AppleAuthentication.isAvailableAsync(); }
export async function getAppleDeletionCode(subject?: string) {
  const credentials = subject
    ? await AppleAuthentication.refreshAsync({ user: subject })
    : await AppleAuthentication.signInAsync();
  if (!credentials.authorizationCode) throw new Error('Apple did not return a revocation code.');
  return credentials.authorizationCode;
}
