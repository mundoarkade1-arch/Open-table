import { defineConfig } from "vitest/config";
export default defineConfig({ test: { include: ["packages/**/*.test.ts", "apps/api/**/*.test.ts", "supabase/tests/**/*.test.ts"], testTimeout: 60000 } });
