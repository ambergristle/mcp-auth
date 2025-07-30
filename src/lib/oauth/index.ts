
// export function generateState() {
//     const randomValues = new Uint8Array(32);
//     crypto.getRandomValues(randomValues);
//     return encoding.encodeBase64urlNoPadding(randomValues);
// }

import { encodeJWT } from '@oslojs/jwt';

type StateParams = {
  callbackUrl: string;
  codeVerifier: string;
  expiresAt: number;
  // user data
}

export const generateState = () => {
  // require callback url

  // generate code verifier
  // generate 'state'
  
  const stateData = {
    expiresAt: Date.now() + 10 * 60 * 1000,
  }

  // set in verification, expires in 10 mins

  
  return {
    state,
    codeVerifier,
  }
}

export const parseState = () => {

}