import "dotenv/config";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { auth } from "./auth.js";
import { exercisesRoute } from "./routes/exercises.js";
import { routinesRoute } from "./routes/routines.js";
import { usersRoute } from "./routes/users.js";

const webOrigin = process.env.WEB_ORIGIN ?? "http://localhost:5173";

export const app = new Hono();

app.use(
  "/api/*",
  cors({
    origin: webOrigin,
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    credentials: true,
  })
);

app.get("/api/health", (c) => {
  return c.json({ status: "ok", app: "Rutinas Rugby Provin API" });
});

app.on(["POST", "GET"], "/api/auth/*", (c) => auth.handler(c.req.raw));

app.route("/api/users", usersRoute);
app.route("/api/exercises", exercisesRoute);
app.route("/api/routines", routinesRoute);

const port = Number(process.env.PORT ?? 3001);

if (process.env.NODE_ENV !== "test") {
  console.log(`API escuchando en http://localhost:${port}`);
  serve({ fetch: app.fetch, port });
}
