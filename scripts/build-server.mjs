import { build } from "esbuild";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

await build({
  entryPoints: [path.join(rootDir, "server/index.ts")],
  outfile: path.join(rootDir, "dist-server/index.mjs"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  sourcemap: true,
});

console.log("Built dist-server/index.mjs");
