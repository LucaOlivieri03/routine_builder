import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(rootDir, ".amplify-hosting");
const staticDir = path.join(outDir, "static");
const computeDir = path.join(outDir, "compute", "default");
const computeNodeModules = path.join(computeDir, "node_modules");

rmSync(outDir, { recursive: true, force: true });
mkdirSync(staticDir, { recursive: true });
mkdirSync(computeDir, { recursive: true });

// 1. Copy compiled frontend static assets
cpSync(path.join(rootDir, "web", "dist"), staticDir, { recursive: true });

// 2. Copy compiled Hono API server into Amplify compute target
cpSync(path.join(rootDir, "api", "dist"), computeDir, { recursive: true });

writeFileSync(
  path.join(computeDir, "package.json"),
  JSON.stringify(
    {
      name: "rutinas-rugby-provin-compute",
      private: true,
      type: "module",
      main: "index.js",
    },
    null,
    2
  )
);

// 3. Copy runtime node_modules (dereferencing workspace symlinks like @routine-builder/shared)
cpSync(path.join(rootDir, "node_modules"), computeNodeModules, {
  recursive: true,
  dereference: true,
  filter: (src) => {
    const rel = path.relative(path.join(rootDir, "node_modules"), src);
    if (!rel) return true;
    // Exclude workspace self-links for api/web to avoid recursive copies
    if (
      rel === "@routine-builder/api" ||
      rel === "@routine-builder/web" ||
      rel.startsWith(".bin") ||
      rel.startsWith(".vite")
    ) {
      return false;
    }
    return true;
  },
});

// 4. Write Amplify Hosting deploy manifest
const deployManifest = {
  version: 1,
  framework: {
    name: "hono",
    version: "4.7.5",
  },
  computeResources: [
    {
      name: "default",
      runtime: "nodejs22.x",
      entrypoint: "index.js",
    },
  ],
  routes: [
    {
      path: "/api/*",
      target: {
        kind: "Compute",
        src: "default",
      },
    },
    {
      path: "/*.*",
      target: {
        kind: "Static",
        cacheControl: "public, max-age=31536000, immutable",
      },
      fallback: {
        kind: "Static",
        file: "index.html",
      },
    },
    {
      path: "/*",
      target: {
        kind: "Static",
        file: "index.html",
      },
    },
  ],
};

writeFileSync(
  path.join(outDir, "deploy-manifest.json"),
  JSON.stringify(deployManifest, null, 2)
);

console.log("Built .amplify-hosting bundle (static + Hono compute + deploy-manifest.json)");
