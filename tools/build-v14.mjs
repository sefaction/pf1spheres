// SPDX-License-Identifier: EUPL-1.2
// Node 24 and Python 3 only. Reuse the original compiled LevelDB packs byte-for-byte.
import { stripTypeScriptTypes } from "node:module";
import { readFileSync, writeFileSync, cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const zip = process.argv[2] && resolve(process.argv[2]);
const dist = "dist/v14";
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
for (const entry of ["assets","lang","module.json","module.json.license","spheres.css","templates/spheres-v14.hbs"]) {
  cpSync(join("public",entry), join(dist,entry), {recursive:true});
}
for (const entry of ["LICENSE", "LICENSES", "CREDITS.md", "README.md", "CHANGELOG.md"]) {
  cpSync(entry,join(dist,entry),{recursive:true});
}
const seen = new Set();
function compile(path) {
  const file = [path,path+".ts",join(path,"index.ts")].find(p => /\.(mjs|ts)$/.test(p) && existsSync(p));
  if (!file) throw Error("Missing module " + path);
  const dest = join(dist,"runtime",relative("src/module",file).replace(/\.ts$/, ".mjs"));
  if (seen.has(file)) return dest;
  seen.add(file);
  const src = readFileSync(file,"utf8");
  const js = file.endsWith(".ts") ? stripTypeScriptTypes(src,{mode:"transform"}) : src;
  const output = js.replace(/from\s+["'](\.[^"']+)["']/g, (_, spec) => {
    const imported = compile(join(dirname(file),spec));
    return 'from "./' + relative(dirname(dest),imported).split(sep).join("/") + '"';
  });
  mkdirSync(dirname(dest), {recursive:true});
  writeFileSync(dest,output); return dest;
}
compile("src/module/pf1spheres");
execFileSync(process.env.PYTHON ?? (process.platform === "win32" ? "python" : "python3"),
  ["tools/package-v14.py", ...(zip ? [zip] : [])], {stdio:"inherit"});
