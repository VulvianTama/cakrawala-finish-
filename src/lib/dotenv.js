import * as nextEnv from "@next/env";

const loadEnvConfig =
  nextEnv?.loadEnvConfig ||
  nextEnv?.default?.loadEnvConfig ||
  (typeof nextEnv === "function" ? nextEnv : null);

const projectDir = process.cwd();
if (typeof loadEnvConfig === "function") {
  loadEnvConfig(projectDir);
}
