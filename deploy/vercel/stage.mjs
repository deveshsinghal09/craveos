import { URL } from "node:url";
import console from "node:console";
import { build } from "esbuild";
import { copyFile, mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const output = await mkdtemp(join(tmpdir(), "craveos-api-"));
await mkdir(join(output, "api"));
await build({
  absWorkingDir: root,
  entryPoints: ["apps/server/src/vercel.ts"],
  platform: "node",
  target: "node22",
  format: "esm",
  bundle: true,
  outfile: join(output, "api/index.mjs"),
  banner: {
    js: 'import {createRequire as cr} from "node:module";const require=cr(import.meta.url);',
  },
  external: ["pg-native"],
});
for (const name of ["vercel.json", "package.json"])
  await copyFile(new URL(name, import.meta.url), join(output, name));
await copyFile(join(root, "docs/results/dashboard.json"), join(output, "dashboard.json"));
await writeFile(join(output, ".vercelignore"), ".env*\n");
console.log(output);
