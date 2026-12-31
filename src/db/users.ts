import { db, isSqlConfigured } from './index.ts';
import { users } from './schema.ts';
import { eq } from 'drizzle-orm';

interface MockUser {
  id: number;
  uid: string;
  email: string;
  name: string | null;
  role: string | null;
  createdAt: Date;
}

const mockUsers = new Map<string, MockUser>();
let mockUserIdSeq = 1;

export async function getOrCreateUser(uid: string, email: string, name?: string) {
  if (!isSqlConfigured) {
    const existing = mockUsers.get(uid);
    if (existing) {
      existing.email = email;
      if (name) existing.name = name;
      return existing;
    }
    const created: MockUser = {
      id: mockUserIdSeq++,
      uid,
      email,
      name: name || email.split('@')[0],
      role: 'member',
      createdAt: new Date(),
    };
    mockUsers.set(uid, created);
    return created;
  }

  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        name: name || email.split('@')[0],
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          ...(name ? { name } : {}),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Error in getOrCreateUser:', error);
    // In case user already exists, fallback to select
    const existing = await db.select().from(users).where(eq(users.uid, uid));
    if (existing.length > 0) return existing[0];
    throw new Error('Failed to create or retrieve user in Cloud SQL', { cause: error });
  }
}

export async function getAllUsers() {
  if (!isSqlConfigured) {
    return Array.from(mockUsers.values());
  }

  try {
    return await db.select().from(users);
  } catch (error) {
    console.error('Database query failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
