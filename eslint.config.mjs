import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          // A request's own host can be one Supabase doesn't allow, or one
          // where the Partner has no session.
          selector:
            "CallExpression[callee.property.name='get'][arguments.0.value=/^(origin|host|x-forwarded-host)$/i]",
          message: "Build the app's own URLs with siteUrl() from @/lib/site-url, not from request headers.",
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
