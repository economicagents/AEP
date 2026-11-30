import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const webRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(webRoot, "package.json"));
const pkgJson = require.resolve("@opennextjs/cloudflare/package.json");
const bin = join(dirname(pkgJson), require(pkgJson).bin["opennextjs-cloudflare"]);
const nodeDir = dirname(process.execPath);
const result = spawnSync(process.execPath, [bin, "build"], {
  cwd: webRoot,
  stdio: "inherit",
  env: {
    ...process.env,
    PATH: `${nodeDir}${process.platform === "win32" ? ";" : ":"}${process.env.PATH ?? ""}`,
  },
});
process.exit(result.status ?? 1);
