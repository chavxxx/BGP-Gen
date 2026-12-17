import { cp, mkdir, rm } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(".");
const out = resolve(root, "desktop-dist");
const assets = ["index.html", "styles.css", "manifest.webmanifest", "src", "icons"];
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const item of assets) {
  await cp(resolve(root, item), resolve(out, item), { recursive: true });
}
console.log("Prepared static desktop frontend in desktop-dist/");
