import { defineConfig } from "vitest/config";
export default defineConfig({ esbuild: { jsx: "automatic" }, test: { include: ["packages/**/*.test.ts", "apps/api/**/*.test.ts", "apps/web/**/*.test.tsx", "supabase/tests/**/*.test.ts"], testTimeout: 60000 } });
