import { copyFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const dist = path.resolve("dist");
const index = path.join(dist, "index.html");

copyFileSync(index, path.join(dist, "404.html"));
writeFileSync(path.join(dist, ".nojekyll"), "");

console.log("Создан dist/404.html и dist/.nojekyll для GitHub Pages.");
