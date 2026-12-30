import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import pluginSecurity from "eslint-plugin-security";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  pluginSecurity.configs.recommended,
  {
    // Pages and actions must go through src/lib/registry, which decides who may see what.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/lib/database/**", "src/lib/registry/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/generated/prisma/**", "@prisma/*", "better-sqlite3", "**/lib/database/**", "**/lib/registry/*"],
              message: "Read and write data through @/lib/registry so the visibility rules apply.",
            },
          ],
        },
      ],
    },
  },
  {
    // These files read paths set by the server's owner or a test, never by a user.
    files: ["scripts/**", "src/lib/database/**", "src/lib/registry/__tests__/**"],
    rules: { "security/detect-non-literal-fs-filename": "off" },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "src/generated/**",
    "next-env.d.ts",
  ]),
]);
