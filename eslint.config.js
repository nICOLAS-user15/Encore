import js from '@eslint/js'
import prettier from 'eslint-config-prettier/flat'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig([
  globalIgnores(['dist', 'dev-dist', 'coverage', 'playwright-report', 'test-results']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      // Type information for the promise rules below (reads the tsconfig of each file).
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // Every database write is a promise. One that is neither awaited nor marked with
      // `void` fails silently (no toast, no error screen): the linter refuses it.
      '@typescript-eslint/no-floating-promises': 'error',
      // An async function where a plain callback is expected (e.g. `onClick={save}`)
      // also drops its errors: write `() => void save()`.
      '@typescript-eslint/no-misused-promises': 'error',
      // `await` on something that is not a promise usually hides a missing call.
      '@typescript-eslint/await-thenable': 'error',
    },
  },
  // Always last: turns off style rules that would clash with Prettier.
  prettier,
])
