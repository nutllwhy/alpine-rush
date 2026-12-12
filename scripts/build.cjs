const { readFileSync, writeFileSync, mkdirSync } = require("node:fs");
const path = require("node:path");
const esbuild = require("esbuild");
const root = path.resolve(__dirname, "..");
const read = (name) => readFileSync(path.join(root, name), "utf8");
const game = esbuild.buildSync({
  absWorkingDir: root,
  entryPoints: ["src/main.js"],
  bundle: true,
  write: false,
  format: "iife",
  minify: true,
  legalComments: "none",
  target: "es2020",
  define: { DEBUG: "false" },
}).outputFiles[0].text;

const template = read("src/ui.html");
const marker = "/*MAIN*/";
if (template.split(marker).length !== 2) throw new Error("Missing or duplicate script marker");
const credit = [read("LICENSE"), read("node_modules/three/LICENSE")]
  .map((text) => text.trim())
  .join("\n\n");
const script = "/*!\n" + credit + "\n*/\n" + game.replaceAll(/<\/script/gi, "<\\/script");
const html = template.replace(marker, () => script);
mkdirSync(path.join(root, "docs"), { recursive: true });
writeFileSync(path.join(root, "docs/index.html"), html);
console.log("Built docs/index.html (" + Buffer.byteLength(html) + " bytes)");
