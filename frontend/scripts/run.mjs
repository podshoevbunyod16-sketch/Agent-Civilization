import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const commands = {
  tsc: "typescript/bin/tsc",
  vite: "vite/bin/vite.js",
  vitest: "vitest/vitest.mjs",
};

const [name, ...args] = process.argv.slice(2);
const command = commands[name];

if (!command) {
  console.error(`Неизвестная команда: ${name ?? ""}`);
  process.exit(2);
}

const target = path.resolve("node_modules", command);
if (!existsSync(target)) {
  console.error(`Не найден ${target}. Выполните npm ci.`);
  process.exit(1);
}

if (!process.env.ESBUILD_BINARY_PATH && (name === "vite" || name === "vitest")) {
  const require = createRequire(import.meta.url);
  const packageName = `@esbuild/${process.platform}-${process.arch}`;
  try {
    const packageJson = require.resolve(`${packageName}/package.json`);
    const binary = path.join(
      path.dirname(packageJson),
      "bin",
      process.platform === "win32" ? "esbuild.exe" : "esbuild",
    );
    if (existsSync(binary)) {
      process.env.ESBUILD_BINARY_PATH = binary;
    }
  } catch {}
}

const result = spawnSync(process.execPath, [target, ...args], {
  stdio: "inherit",
  env: process.env,
});

process.exit(result.status ?? 1);
