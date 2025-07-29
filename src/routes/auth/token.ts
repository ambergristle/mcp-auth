import { eq } from 'drizzle-orm';
import { Context, Hono } from 'hono';
import { z } from 'zod';
import { AccessTokens, Clients, Users, VerificationCodes } from '../../db/schema';
import { generateSecureRandomString, hashCodeVerifier } from '../../lib/auth';
import { TokenError } from '../../lib/errors';
import { dbProvider } from '../../middleware/dbProvider';
import { decodeBase64 } from '@oslojs/encoding';
import { DatabaseClient } from '../../db/types';
import { ZVerificationValue } from '../../lib/mcp/dtos';
import { config } from '../../lib/oauth/config';

const ZAccessTokenRequestParams = z.object({
  grant_type: z.literal('authorization_code'),
  code: z.string(),
  code_verifier: z.string(),
  redirect_uri: z.string(), // technically optional if not included in auth
  client_id: z.string().optional(),
  // resource?
});

const ZRefreshTokenRequestParams = z.object({
  grant_type: z.literal('refresh_token'),
  refresh_token: z.string()
  // scope?
  // resource?
});

const ZTokenRequestParams = z.discriminatedUnion('grant_type', [
  ZAccessTokenRequestParams,
  ZRefreshTokenRequestParams,
]);

const token = new Hono()

  .options('/token', (c) => {
    c.header('Access-Control-Allow-Origin', '*');
    c.header('Access-Control-Allow-Methods', 'POST, OPTIONS');
    c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    c.header('Access-Control-Max-Age', '86400');

    return c.body(null);
  })

  .post('/token', dbProvider, async (c) => {
    c.header('Access-Control-Allow-Origin', '*');
    c.header('Access-Control-Allow-Methods', 'POST, OPTIONS');
    c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    c.header('Access-Control-Max-Age', '86400');

    const query = c.req.query();

    try {
      let clientId = await authenticateClient(c);
      
      const result = ZTokenRequestParams.safeParse(query);
      if (!result.success) {
        throw new TokenError({
          code: 'invalid_request',
          description: result.error.issues.map(({ message }) => message).join(', '),
        });
      }
      
      switch (result.data.grant_type) {
        case 'authorization_code': {

          const {
            redirect_uri,
            code,
            code_verifier,
            client_id,
          } = result.data;

          if (!clientId) {
            if (!client_id) {
              throw new TokenError({
                code: 'invalid_client',
                description: 'client_id is required',
              });
            }

            clientId = client_id;
          }
          
          const verificationCode = await c.var.db
            .select()
            .from(VerificationCodes)
            .where(eq(VerificationCodes.code, code))
            .then(([result]) => {
              if (!result) {
                return null;
              }
    
              return {
                ...result,
                value: ZVerificationValue.parse(
                  JSON.parse(result.value)
                ),
              };
            });

          if (!verificationCode) {
            throw new TokenError({
              code: 'invalid_grant',
              description: 'invalid code',
            });
          }

          if (verificationCode.expiresAt.getTime() < Date.now()) {
            throw new TokenError({
              code: 'invalid_grant',
              description: 'expired code',
            });
          }

          await c.var.db
            .delete(VerificationCodes)
            .where(eq(VerificationCodes.id, verificationCode.id));

          const verificationValue = verificationCode.value;
          // client_id must equal that bound to authorization code
          if (clientId !== verificationValue.clientId) {
            throw new TokenError({
              code: 'invalid_client',
              description: 'invalid client_id',
            });
          }

          // redirect_uri, if provided, must match that used for /authorize request
          if (redirect_uri !== verificationValue.redirectUri) {
            throw new TokenError({
              code: 'invalid_client',
              description: 'invalid redirect_uri',
            });
          }

          // PKCE check
          const challenge = await hashCodeVerifier(code_verifier);
          if (challenge !== verificationValue.codeChallenge) {
            throw new TokenError({
              code: 'invalid_request',
              description: 'invalid code_verifier',
            });
          }

          const user = await c.var.db
            .select()
            .from(Users)
            .where(eq(Users.id, verificationValue.userId))
            .then(([result]) => {
              if (!result) {
                return null;
              }
    
              return result;
            })
    
          if (!user) {
            throw new TokenError({
              code: 'invalid_grant',
              description: 'user not found',
            });
          }
          
          const requestedScopes = verificationValue.scopes;

          const { accessToken, refreshToken } = await generateTokens(c.var.db, {
            clientId,
            userId: verificationValue.userId,
            scopes: verificationValue.scopes,
          });

          return c.json({
            access_token: accessToken,
            token_type: 'Bearer',
            expires_in: config.accessTokenExpiresInMs,
            refresh_token: refreshToken,
            // optional if identical to requested
            scope: requestedScopes.join(' '),
          }, 200, {
            'Cache-Control': 'no-store',
            'Pragma': 'no-cache',
          });
        }

        case 'refresh_token': {

          const { refresh_token } = result.data;

          const tokens = await c.var.db
            .select()
            .from(AccessTokens)
            .where(eq(AccessTokens.refreshToken, refresh_token))
            .limit(1)
            .then(([result]) => {
              if (!result) {
                return null;
              }
  
              return {
                ...result,
                scopes: result.scopes.split(','),
              };
            });

          if (!tokens) {
            throw new TokenError({
              code: 'invalid_grant',
              description: 'invalid refresh_token',
            });
          }

          if (clientId !== tokens.clientId) {
            throw new TokenError({
              code: 'invalid_client',
              description: 'invalid client_id',
            });
          }

          if (tokens.refreshTokenExpiresAt < new Date()) {
            throw new TokenError({
              code: 'invalid_grant',
              description: 'refresh_token expired',
            });
          }

          const { accessToken, refreshToken } = await generateTokens(c.var.db, {
            clientId,
            userId: tokens.userId,
            scopes: tokens.scopes,
          })

          return c.json({
            access_token: accessToken,
            token_type: 'Bearer',
            expires_in: config.accessTokenExpiresInMs,
            refresh_token: refreshToken,
            scope: tokens.scopes.join(' '),
          }, 200, {
            'Cache-Control': 'no-store',
            'Pragma': 'no-cache',
          });
        }

        default: {
          throw new TokenError({
            code: 'unsupported_grant_type',
          });
        }
      }

    } catch (error) {
      console.error(error);

      if (error instanceof TokenError) {
        return error.json(c);
      }
      
      return TokenError.json(c, {
        code: 'server_error',
        description: 'something went wrong',
      });
    }

  });

export default token;



type TokenParams = {
  clientId: string;
  userId: string;
  scopes: string[];
}

const generateTokens = async (db: DatabaseClient, {
  clientId,
  userId,
  scopes,
}: TokenParams) => {
  const accessToken = generateSecureRandomString(32);
  const refreshToken = generateSecureRandomString(32);

  const accessTokenExpiresAt = new Date(Date.now() + config.accessTokenExpiresInMs);
  const refreshTokenExpiresAt = new Date(Date.now() + config.refreshTokenExpiresInMs);

  await db
    .insert(AccessTokens)
    .values({
      clientId,
      userId,
      scope: scopes.join(' '),
      accessToken,
      accessTokenExpiresAt,
      refreshToken,
      refreshTokenExpiresAt
    });

  return {
    accessToken,
    refreshToken,
  }
}

// const generateIdToken = async () => {
//   const secretKey = {
//     alg: 'HS256',
//     key: await crypto.subtle.generateKey({
//       name: 'HMAC',
//       hash: 'SHA-256',
//     }, true, ['sign', 'verify']),
//   };

//   // todo: profile, email, based on scopes
//   const userClaims = {};
//   const idToken = new jose.SignJWT({
//     sub: user.id,
//     aud: clientId,
//     iat: Date.now(),
//     // auth_time: session?.createdAt.getTime(), // todo
//     nonce: verificationValue.nonce,
//     // todo: configurable? validate against metadata
//     acr: 'urn:mace:incommon:iap:silver',
//     ...userClaims,
//   })
//     .setProtectedHeader({ alg: secretKey.alg })
//     .setIssuedAt()
//     .setExpirationTime(
//       Math.floor(Date.now() / 1000) + config.accessTokenExpiresInMs
//     )
//     .sign(secretKey.key)
  
//   return idToken;
// }


const authenticateClient = async (
  c: Context<{ Variables: { db: DatabaseClient } }>
): Promise<string | undefined> => {

  const authorization = c.req.header('Authorization');
  if (!authorization || !authorization.startsWith('Basic ')) {
    return undefined;
  }

  try {
    const encoded = authorization.replace('Basic ', '');
    const decoded = new TextDecoder().decode(decodeBase64(encoded));

    const [clientId, clientSecret] = decoded.split(':');
    if (!clientId || !clientSecret) {
      throw new TokenError({
        code: 'invalid_client',
        description: 'invalid header format',
        header: true,
      });
    }

    const client = await c.var.db
      .select()
      .from(Clients)
      .where(eq(Clients.clientId, clientId))
      .then(([result]) => {
        if (!result) {
          return null;
        }

        return {
          ...result,
          redirectUris: result.redirectUris.split(','),
          ...(result.metadata && {
            metadata: JSON.parse(result.metadata),
          })
        }
      });

    if (!client) {
      throw new TokenError({
        code: 'invalid_client',
        description: 'invalid client_id',
      });
    }

    if (client.disabled) {
      throw new TokenError({
        code: 'invalid_client',
        description: 'client disabled',
      });
    }

    if (client.type === 'public') {
      return clientId;
    }

    if (!clientSecret) {
      throw new TokenError({
        code: 'invalid_client',
        description: 'client_secret is required',
        header: true,
      });
    }

    if (!client.clientSecret) {
      throw new TokenError({
        code: 'invalid_client',
        description: 'confidential client missing secret',
        header: true,
      });
    }

    if (clientSecret !== client.clientSecret) {
      throw new TokenError({
        code: 'invalid_client',
        description: 'invalid client_secret',
        header: true,
      });
    }

    return clientId;

  } catch (error) {
    if (error instanceof TokenError) {
      throw error;
    }

    throw new TokenError({
      code: 'invalid_client',
      description: 'invalid header format',
      header: true,
    });
  }
}