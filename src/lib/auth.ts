
/**
 * @see https://lucia-auth.com/sessions/basic#generating-ids-and-secrets
 */
export const generateSecureRandomString = (length: number) => {
  const alphabet = 'abcdefghijkmnpqrstuvwxyz23456789';

  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);

  let result = '';
  for (let i = 0; i < bytes.length; i++) {
    result += alphabet[bytes[i] >> 3];
  }

  return result;
}
