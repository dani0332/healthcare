import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    files: ["components/**/*.{ts,tsx}", "app/**/*.{ts,tsx}"],
    // API routes and server actions are never shipped to the browser; avoid
    // false positives on e.g. console messages that name env vars.
    ignores: ["app/**/route.ts", "app/actions/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "Literal[value=/ANTHROPIC_API_KEY|SUPABASE_SERVICE_ROLE_KEY|RESEND_API_KEY/]",
          message:
            "Server-only environment variable referenced in potentially client-side code. Move to a server action or API route.",
        },
      ],
    },
  },
]);

export default eslintConfig;
