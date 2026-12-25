import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'
import jsxA11y from 'eslint-plugin-jsx-a11y-x'

const USE_CATALOG = 'Put text for people in src/text/en.json, and use t().'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.strictTypeChecked,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      reactX.configs['recommended-typescript'],
      reactDom.configs.recommended,
      jsxA11y.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        tsconfigRootDir: import.meta.dirname,
        projectService: true,
      },
      globals: globals.browser,
    },
    rules: {
      '@typescript-eslint/no-empty-object-type': ['error', { allowInterfaces: 'with-single-extends' }],
    }
  },
  {
    // The text people read is all in src/text/en.json, so it can be translated (WP-61)
    files: ['src/**/*.tsx'],
    ignores: ['**/*.test.tsx', 'src/test/**'],
    rules: {
      'no-restricted-syntax': ['error',
        { selector: 'JSXText[value=/[a-z]/i]', message: USE_CATALOG },
        { selector: 'JSXAttribute[name.name=/^(aria-label|alt|label|placeholder|title)$/] > Literal', message: USE_CATALOG },
        { selector: 'JSXAttribute[name.name=/^(aria-label|alt|label|placeholder|title)$/] > JSXExpressionContainer > TemplateLiteral > TemplateElement[value.raw=/[a-z]{2}/i]', message: USE_CATALOG },
        { selector: 'CallExpression[callee.name=/^set(Message|Problem|Saved)$/] > :matches(Literal[value=/[a-z]/i], TemplateLiteral:has(TemplateElement[value.raw=/[a-z]{2}/i]))', message: USE_CATALOG },
        { selector: 'JSXExpressionContainer > ConditionalExpression > Literal[value=/^[A-Z].*[a-z]/]', message: USE_CATALOG },
      ],
    }
  },
])
