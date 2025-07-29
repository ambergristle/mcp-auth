import { z } from "zod";

// type AuthorizationCodeRequestData = {
//   client_id: string;
//   response_type: 'code';
//   /** Optional, but required by business logic */
//   redirect_uri?: string;
//   /** Optional, can be defaulted */
//   scope?: string;
//   /** Recommended */
//   state?: string;
//   /** Required for PKCE flow */
//   code_challenge?: string
//   /** Optional @default 'plain' */
//   code_challenge_method?: 'plain' | 'S256';
// }

type AuthorizationCodeRequestData = z.infer<typeof ZAuthorizationCodeRequestData>;
const ZAuthorizationCodeRequestData = z.object({
  client_id: z.string(),
  response_type: z.literal('code'),
  redirect_uri: z.string(),
  scope: z.string(),
  state: z.string(),
  code_challenge: z.string(),
  code_challenge_method: z.enum(['plain', 'S256']).default('plain'),
});

export type AuthorizationRequestData = AuthorizationCodeRequestData;