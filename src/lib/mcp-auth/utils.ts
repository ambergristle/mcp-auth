import { encodeBase64urlNoPadding } from '@oslojs/encoding';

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

/**
 * @see https://www.rfc-editor.org/rfc/rfc7636#section-4.6
 * @param verifier 
 * @returns 
 */
export const hashCodeVerifier = async (verifier: string): Promise<string> => {
  const bytes = new TextEncoder().encode(verifier)
  const hashBuffer = await crypto.subtle.digest('SHA-256', bytes);
  return encodeBase64urlNoPadding(new Uint8Array(hashBuffer));
}


export const validateRedirectUris = (uris: string[]): { ok: true } | { ok: false; error: string } => {
  for (const uri in uris) {
    if (!URL.canParse(uri)) {
      return { ok: false, error: 'redirect_uris must be absolute' };
    }
    if (!uri.startsWith('https')) {
      return { ok: false, error: 'redirect_uris must use https'};
    }
    if (uri.includes('#')) {
      return { ok: false, error: 'redirect_uris cannot include fragments' };
    }
  }

  return { ok: true };
}