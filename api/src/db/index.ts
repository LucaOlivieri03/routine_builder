import "dotenv/config";
import { createDatabaseConnector } from "@aws-amplifygen3/db-js";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.js";

const useAmplifyConnector =
  process.env.NODE_ENV !== "test" &&
  Boolean(
    process.env.AMPLIFY_BACKEND_BRANCH_ARN || process.env.AMPLIFY_BACKEND_URL
  );

export const sqlClient = useAmplifyConnector
  ? postgres(await createDatabaseConnector().postgresJsOptions())
  : postgres(
      process.env.DATABASE_URL ??
        "postgresql://postgres:postgres@localhost:5432/routine_builder",
      { max: 10 }
    );

export const db = drizzle(sqlClient, { schema });
