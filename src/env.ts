import { existsSync } from "node:fs";

export function loadEnv(): void {
  if (existsSync(".env")) {
    process.loadEnvFile(".env");
  }
}
