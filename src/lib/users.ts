import { eq } from "drizzle-orm";
import { Users, type User } from "../db/schema";
import { DatabaseClient } from "../db/types";
import { generateSecureRandomString } from "./auth"

export const createUser = async (
  db: DatabaseClient,
  userData: Omit<User, 'id'>,
): Promise<User> => {
  // todo: is this sufficiently unique?
  const id = generateSecureRandomString(24);

  const [user] = await db
    .insert(Users)
    .values({
      id,
      username: userData.username,
      provider: userData.provider,
      providerID: userData.providerID,
    })
    .returning();

  if (!user) {
    throw new Error('Unexpected Error: User insert failed');
  }

  return user;
}

export const getUserWithProviderID = async (
  db: DatabaseClient,
  providerID: string,
): Promise<User | null> => {
  const [user] = await db
    .select()
    .from(Users)
    .where(eq(Users.providerID, providerID))

  if (!user) {
    return null;
  }

  return user;
}