// ESLint (#264): regras de hooks e de acessibilidade estática que o `tsc` não cobre.
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

// #292: todas as regras de hooks (React Compiler) e de acessibilidade valem como erro; o script `lint`
// usa --max-warnings 0. Exceção pontual só com eslint-disable-next-line e o motivo na linha anterior.
export default defineConfig(
  { ignores: ['dist/**', 'coverage/**'] },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommended, jsxA11y.flatConfigs.recommended],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-hooks/rules-of-hooks': 'error',
      '@typescript-eslint/no-unused-vars': ['error', {
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_',
        caughtErrorsIgnorePattern: '^_',
      }],
      // Timers declarados antes do closure que os limpa e atribuídos depois (useBootstrapRequest).
      'prefer-const': ['error', { ignoreReadBeforeAssign: true }],
      // Rótulo com o texto dentro de um título (<label><div><h3>…</h3></div><input/></label>, preferências de cookies).
      'jsx-a11y/label-has-associated-control': ['error', { depth: 3 }],
    },
  },
  {
    // #482: "hoje" tirado do relógio real quebrava o CI (UTC) à noite. Em teste, use data fixa ou
    // vi.setSystemTime; se o dia não importa (ou é local dos dois lados), eslint-disable-next-line com o motivo.
    // Date.now() para expiração (agora + N minutos) continua livre: não depende de dia nem de fuso.
    files: ['src/**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': ['error', {
        selector: "NewExpression[callee.name='Date'][arguments.length=0]",
        message: 'Teste não deve depender do dia de hoje: use data fixa ou vi.setSystemTime (ou eslint-disable-next-line com o motivo).',
      }],
    },
  },
);
