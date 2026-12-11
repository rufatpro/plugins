import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const binDir = path.join(__dirname, "bin");
fs.mkdirSync(binDir, { recursive: true });

await esbuild.build({
  entryPoints: [path.join(__dirname, "src", "server.mjs")],
  outfile: path.join(binDir, "server.mjs"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  external: ["node:*"],
  banner: {
    js: 'import { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);',
  },
});

const uiResult = await esbuild.build({
  entryPoints: [path.join(__dirname, "src", "ui", "app.ts")],
  bundle: true,
  write: false,
  platform: "browser",
  format: "esm",
  target: "es2022",
  minify: true,
});

const jsCode = uiResult.outputFiles[0].text;
const template = fs.readFileSync(
  path.join(__dirname, "src", "ui", "template.html"),
  "utf-8"
);
const finalHtml = template.replace("/* __APP_BUNDLE__ */", () => jsCode);
fs.writeFileSync(path.join(binDir, "app.html"), finalHtml, "utf-8");

const serverSize = fs.statSync(path.join(binDir, "server.mjs")).size;
const htmlSize = fs.statSync(path.join(binDir, "app.html")).size;
console.log(
  `Built bin/server.mjs (${(serverSize / 1024).toFixed(1)} KB) and bin/app.html (${(htmlSize / 1024).toFixed(1)} KB)`
);
