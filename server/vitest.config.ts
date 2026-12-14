import { defineConfig } from "vitest/config";

// Password hashing (scrypt) is deliberately slow, so allow generous time.
export default defineConfig({ test: { testTimeout: 30000 } });
