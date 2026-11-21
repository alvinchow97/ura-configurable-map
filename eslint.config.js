import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

// Non-type-aware rules keep linting fast. Type-aware rules (tseslint.configs.recommendedTypeChecked)
// can be enabled later per package if needed.
export default tseslint.config(
  { ignores: ["**/dist/**", "**/node_modules/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
    plugins: { "react-hooks": reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    files: ["apps/api/**/*.ts", "*.js"],
    languageOptions: { globals: globals.node },
  },
  // Must be last: turns off rules that conflict with Prettier formatting.
  prettier,
);
