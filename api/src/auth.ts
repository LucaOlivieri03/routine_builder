import "dotenv/config";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { count } from "drizzle-orm";
import { db } from "./db/index.js";
import * as schema from "./db/schema.js";

const webOrigin = process.env.WEB_ORIGIN ?? "http://localhost:5173";
const baseURL = process.env.BETTER_AUTH_URL ?? "http://localhost:3001";
const secret =
  process.env.BETTER_AUTH_SECRET ??
  "dev-local-rutinas-rugby-provin-secret-32-chars-min";

const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "";

export const isGoogleSsoEnabled = Boolean(googleClientId && googleClientSecret);

export const auth = betterAuth({
  baseURL,
  secret,
  trustedOrigins: [webOrigin, baseURL],
  database: drizzleAdapter(db, {
    provider: "pg",
    usePlural: true,
    schema,
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
  },
  ...(isGoogleSsoEnabled
    ? {
        socialProviders: {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
          },
        },
      }
    : {}),
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "athlete",
        input: false,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const [row] = await db.select({ total: count() }).from(schema.users);
          const isFirstUser = Number(row?.total ?? 0) === 0;
          return {
            data: {
              ...user,
              role: isFirstUser ? "coach" : "athlete",
            },
          };
        },
      },
    },
  },
});

export type AuthUser = typeof auth.$Infer.Session.user & {
  role: "coach" | "athlete";
};
