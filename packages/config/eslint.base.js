// Shared ESLint flat config for Node/TypeScript packages (the Expo app uses eslint-config-expo).
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * @param {{ tsconfigRootDir: string }} options
 */
export function nodeTypeScriptConfig({ tsconfigRootDir }) {
  return tseslint.config(
    { ignores: ['dist/**', 'src/generated/**', 'coverage/**'] },
    js.configs.recommended,
    ...tseslint.configs.strictTypeChecked,
    {
      languageOptions: {
        globals: globals.node,
        parserOptions: { projectService: true, tsconfigRootDir },
      },
      rules: {
        '@typescript-eslint/no-explicit-any': 'error',
        '@typescript-eslint/consistent-type-imports': [
          'error',
          { fixStyle: 'inline-type-imports' },
        ],
        // NestJS modules and DI classes are often intentionally empty or static-only.
        '@typescript-eslint/no-extraneous-class': 'off',
      },
    },
    {
      files: ['**/*.js', '**/*.mjs'],
      ...tseslint.configs.disableTypeChecked,
    },
  );
}
