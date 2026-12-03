import crypto from 'crypto';
import { and, eq, gt, isNotNull, lt } from 'drizzle-orm';
import { db } from './index.ts';
import { adminSessions, users, type UserRecord } from './schema.ts';

const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function isEnvAdminOverrideActive(): boolean {
  const envPass = process.env.ADMIN_PASSWORD;
  return typeof envPass === 'string' && envPass.trim().length > 0;
}

export async function getAuthBootstrapStatus(): Promise<{
  needsSetup: boolean;
  envOverrideActive: boolean;
}> {
  try {
    const envOverrideActive = isEnvAdminOverrideActive();
    if (envOverrideActive) {
      return { needsSetup: false, envOverrideActive: true };
    }

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.role, 'admin'), isNotNull(users.passwordHash)))
      .limit(1);

    return {
      needsSetup: existing.length === 0,
      envOverrideActive: false,
    };
  } catch (error) {
    console.error('Database query failed in getAuthBootstrapStatus:', error);
    throw new Error('Gagal memeriksa status autentikasi admin.', {
      cause: error,
    });
  }
}

export async function setupInitialAdminAccount(input: {
  username: string;
  password: string;
  name?: string;
}): Promise<UserRecord | null> {
  try {
    if (isEnvAdminOverrideActive()) {
      return null;
    }

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.role, 'admin'), isNotNull(users.passwordHash)))
      .limit(1);

    if (existing.length > 0) {
      return null;
    }

    const normalizedUsername = input.username.trim().toLowerCase();
    const uid = `local-${normalizedUsername}`;
    const passwordHash = hashPassword(input.password);
    const now = new Date();

    const result = await db
      .insert(users)
      .values({
        uid,
        username: normalizedUsername,
        email: `${normalizedUsername}@fajaria.local`,
        name: input.name?.trim() || 'Administrator FAJARIA',
        passwordHash,
        role: 'admin',
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: users.username,
        set: {
          passwordHash,
          role: 'admin',
          updatedAt: now,
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database query failed in setupInitialAdminAccount:', error);
    throw new Error('Gagal membuat akun administrator awal.', { cause: error });
  }
}

export async function authenticateAdminCredentials(
  username: string,
  password: string
): Promise<UserRecord | null> {
  try {
    const normalizedUsername = username.trim().toLowerCase();
    if (!normalizedUsername || !password) return null;

    // If ADMIN_PASSWORD environment variable is explicitly set, it always overrides DB hash
    if (isEnvAdminOverrideActive()) {
      const expectedUser = (process.env.ADMIN_USERNAME || 'admin')
        .trim()
        .toLowerCase();
      const expectedPass = process.env.ADMIN_PASSWORD || '';
      const userOk = timingSafeStringEqual(normalizedUsername, expectedUser);
      const passOk = timingSafeStringEqual(password, expectedPass);
      if (!userOk || !passOk) return null;

      const now = new Date();
      const existingByUsername = await db
        .select()
        .from(users)
        .where(eq(users.username, expectedUser))
        .limit(1);

      if (existingByUsername.length > 0) {
        const updated = await db
          .update(users)
          .set({
            role: 'admin',
            updatedAt: now,
          })
          .where(eq(users.id, existingByUsername[0].id))
          .returning();
        return updated[0];
      }

      const uid = `env-${expectedUser}`;
      const inserted = await db
        .insert(users)
        .values({
          uid,
          username: expectedUser,
          email: `${expectedUser}@fajaria.local`,
          name: 'Administrator FAJARIA',
          role: 'admin',
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            username: expectedUser,
            role: 'admin',
            updatedAt: now,
          },
        })
        .returning();

      return inserted[0];
    }

    const found = await db
      .select()
      .from(users)
      .where(and(eq(users.username, normalizedUsername), eq(users.role, 'admin')))
      .limit(1);

    if (found.length === 0) return null;
    const user = found[0];
    if (!user.passwordHash) return null;

    const valid = verifyPassword(password, user.passwordHash);
    return valid ? user : null;
  } catch (error) {
    console.error('Database query failed in authenticateAdminCredentials:', error);
    throw new Error('Gagal memverifikasi kredensial admin.', { cause: error });
  }
}

export async function createAdminSession(userId: number): Promise<string> {
  try {
    const now = new Date();
    // Periodically clear expired sessions
    await db
      .delete(adminSessions)
      .where(lt(adminSessions.expiresAt, now));

    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = hashSessionToken(rawToken);
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

    await db.insert(adminSessions).values({
      tokenHash,
      userId,
      expiresAt,
      createdAt: now,
    });

    return rawToken;
  } catch (error) {
    console.error('Database query failed in createAdminSession:', error);
    throw new Error('Gagal membuat sesi login admin.', { cause: error });
  }
}

export async function verifyAdminSessionToken(
  rawToken: string
): Promise<UserRecord | null> {
  try {
    const tokenHash = hashSessionToken(rawToken);
    const now = new Date();

    const rows = await db
      .select({ user: users })
      .from(adminSessions)
      .innerJoin(users, eq(adminSessions.userId, users.id))
      .where(
        and(
          eq(adminSessions.tokenHash, tokenHash),
          gt(adminSessions.expiresAt, now),
          eq(users.role, 'admin')
        )
      )
      .limit(1);

    return rows.length > 0 ? rows[0].user : null;
  } catch (error) {
    console.error('Database query failed in verifyAdminSessionToken:', error);
    throw new Error('Gagal memverifikasi sesi admin.', { cause: error });
  }
}

export async function revokeAdminSessionToken(rawToken: string): Promise<void> {
  try {
    const tokenHash = hashSessionToken(rawToken);
    await db
      .delete(adminSessions)
      .where(eq(adminSessions.tokenHash, tokenHash));
  } catch (error) {
    console.error('Database query failed in revokeAdminSessionToken:', error);
    throw new Error('Gagal mengakhiri sesi admin.', { cause: error });
  }
}

export async function changeAdminPassword(
  userId: number,
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    if (isEnvAdminOverrideActive()) {
      return {
        ok: false,
        error:
          'Password admin saat ini dikelola melalui variabel lingkungan ADMIN_PASSWORD.',
      };
    }

    const found = await db
      .select()
      .from(users)
      .where(and(eq(users.id, userId), eq(users.role, 'admin')))
      .limit(1);

    if (found.length === 0 || !found[0].passwordHash) {
      return { ok: false, error: 'Akun admin tidak ditemukan.' };
    }

    if (!verifyPassword(currentPassword, found[0].passwordHash)) {
      return { ok: false, error: 'Password saat ini tidak sesuai.' };
    }

    const nextHash = hashPassword(newPassword);
    await db
      .update(users)
      .set({
        passwordHash: nextHash,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));

    return { ok: true };
  } catch (error) {
    console.error('Database query failed in changeAdminPassword:', error);
    throw new Error('Gagal memperbarui password admin.', { cause: error });
  }
}
