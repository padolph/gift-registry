import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import pluginSecurity from "eslint-plugin-security";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  pluginSecurity.configs.recommended,
  {
    // Pages and actions must go through src/lib/registry, which decides who may see what,
    // src/lib/auth, which decides who is signed in, and src/lib/admin and src/lib/backup, which
    // check for an admin.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/lib/admin/**", "src/lib/auth/**", "src/lib/backup/**", "src/lib/database/**", "src/lib/registry/**", "src/lib/testing/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/generated/prisma/**", "@prisma/*", "better-sqlite3", "**/lib/database/**", "**/lib/registry/*", "**/lib/auth/*", "**/lib/admin/*", "**/lib/backup/*"],
              message: "Use @/lib/registry, @/lib/auth and @/lib/admin so the visibility and sign-in rules apply.",
            },
          ],
        },
      ],
    },
  },
  {
    // These files read paths set by the server's owner or a test, never by a user.
    files: ["e2e/**", "scripts/**", "src/lib/auth/**", "src/lib/backup/**", "src/lib/database/**", "src/lib/testing/**"],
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
