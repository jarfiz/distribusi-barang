import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { count } from "drizzle-orm";
import { db, ensureDbReady } from "@/db";
import * as schema from "@/db/schema";

export const DEFAULT_OFFICIAL_ADMIN = {
  name: "Pengurus Barang BRIDA Sumsel",
  email: "pengurusbarang@brida.sumselprov.go.id",
  password: "brida2026",
};

export const auth = betterAuth({
  secret:
    process.env.BETTER_AUTH_SECRET ||
    "si-bmd-ale-brida-sumsel-official-secret-key-2026",
  baseURL:
    process.env.BETTER_AUTH_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000",
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 6,
    autoSignIn: true,
  },
  user: {
    changeEmail: {
      enabled: true,
      updateEmailWithoutVerification: true,
    },
  },
  plugins: [nextCookies()],
});

let adminSeedPromise: Promise<void> | undefined;

export async function ensureAuthReady(): Promise<void> {
  await ensureDbReady();
  if (!adminSeedPromise) {
    adminSeedPromise = (async () => {
      try {
        const existingUsers = await db
          .select({ value: count() })
          .from(schema.user);
        if ((existingUsers[0]?.value ?? 0) === 0) {
          const ctx = await auth.$context;
          const hashedPassword = await ctx.password.hash(
            DEFAULT_OFFICIAL_ADMIN.password
          );
          const createdUser = await ctx.internalAdapter.createUser(
            {
              name: DEFAULT_OFFICIAL_ADMIN.name,
              email: DEFAULT_OFFICIAL_ADMIN.email.toLowerCase(),
              emailVerified: false,
            },
            { method: "email-password" }
          );
          if (createdUser) {
            await ctx.internalAdapter.linkAccount({
              userId: createdUser.id,
              providerId: "credential",
              accountId: createdUser.id,
              password: hashedPassword,
            });
          }
        }
      } catch {
        // Ignore if concurrent request already created the default admin
      }
    })();
  }
  await adminSeedPromise;
}

export async function getServerSession() {
  await ensureAuthReady();
  const reqHeaders = await headers();
  return auth.api.getSession({
    headers: reqHeaders,
  });
}

export async function requireAuthenticatedUser() {
  const session = await getServerSession();
  if (!session?.user) {
    throw new Error("Sesi login Anda telah berakhir. Silakan masuk kembali.");
  }
  return session.user;
}

