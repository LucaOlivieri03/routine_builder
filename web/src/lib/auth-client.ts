import { createAuthClient } from "better-auth/react";
export type { AppUser, UserRole } from "@routine-builder/shared";

const baseURL = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api/auth`
  : `${window.location.origin}/api/auth`;

export const authClient = createAuthClient({ baseURL });
