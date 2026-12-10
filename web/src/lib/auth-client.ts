import { createAuthClient } from "better-auth/react";

const baseURL = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api/auth`
  : `${window.location.origin}/api/auth`;

export const authClient = createAuthClient({ baseURL });

export interface AppUser {
  id: string;
  name: string;
  email: string;
  role: "coach" | "athlete";
  createdAt?: string | Date;
}
