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
          // Base UI defaults these to closeOnClick={false}. An open menu is
          // modal on phones and blocks taps on the rest of the page.
          selector:
            "JSXOpeningElement[name.name=/^DropdownMenu(Radio|Checkbox)Item$/]:not(:has(JSXAttribute[name.name='closeOnClick']))",
          message: "Set closeOnClick explicitly: Base UI keeps the menu open after a choice by default.",
        },
      ],
    },
  },
  {
    files: ["**/*.test.ts", "tests/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@/lib/messages",
              message: "Assert the pt-BR text itself, so the test also checks what the Partner reads.",
            },
          ],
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
    // The bundled scripts (`pnpm build:scripts`).
    "dist/**",
  ]),
]);

export default eslintConfig;
