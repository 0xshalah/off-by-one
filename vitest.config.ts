import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const srcDirectory = fileURLToPath(new URL("./src", import.meta.url));

export default defineConfig({
  // Vite 8 / Vitest 5 preserve JSX unless a runtime is configured. The app
  // does not use @vitejs/plugin-react, so component tests need this to import
  // .tsx modules.
  oxc: {
    jsx: {
      runtime: "automatic",
      importSource: "react",
    },
  },
  resolve: {
    alias: {
      // Mirror the "@/*" path mapping in tsconfig.json so integration tests
      // can import the real route handlers and server modules.
      "@": srcDirectory,
    },
  },
  test: {
    environment: "node",
    include: [
      "src/**/*.test.ts",
      "src/**/*.test.tsx",
      "tests/**/*.test.ts",
      "tests/**/*.test.tsx",
    ],
    testTimeout: 20_000,
    hookTimeout: 20_000,
    // Each test file runs in its own forked child process. src/lib/db.ts keeps
    // a module-level better-sqlite3 singleton, so process isolation is what
    // guarantees that the API integration tests, the relay test and the unit
    // tests never share an open database handle or an in-memory singleton.
    pool: "forks",
  },
});
