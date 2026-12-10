import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ErrorBoundary } from './ErrorBoundary';
import { setErrorReporter } from '../../errorReporting';

afterEach(() => { setErrorReporter(null); vi.restoreAllMocks(); });

function Broken(): never { throw new Error('falha com dado 123.456.789-00'); }

it('mostra um código do erro, o mesmo enviado à telemetria, e o contato do suporte sem a mensagem do erro', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const reporter = vi.fn();
  setErrorReporter(reporter);
  render(<ErrorBoundary><Broken /></ErrorBoundary>);

  const code = screen.getByText(/^ERR-[A-Z2-9]{6}$/).textContent;
  expect(reporter).toHaveBeenCalledWith(expect.any(Error), { source: 'error-boundary', supportCode: code });
  const mailto = decodeURIComponent(screen.getByRole('link', { name: 'Falar com o suporte' }).getAttribute('href') ?? '');
  expect(mailto).toContain(`Código do erro: ${code}`);
  expect(mailto).not.toContain('123.456.789-00');
  expect(screen.getByRole('button', { name: 'Atualizar página' })).toBeVisible();
});
