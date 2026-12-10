import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, vi } from 'vitest';
import App from '../App';
import * as api from '../services';
import type { AuthSession } from '../types';
import { mockSession, toLoginResponse } from './appTestData';

export function getVisibleFirstColumnValues() {
  const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
  // Na lista de usuários o e-mail aparece abaixo do nome; o valor da coluna é o nome.
  return rows.map((row) => {
    const cell = within(row).getAllByRole('cell')[0];
    return (cell.querySelector('.users-name-text strong') ?? cell).textContent?.trim() ?? '';
  });
}

export async function renderAuthenticatedApp(options?: {
  initialPath?: string;
  sessionOverrides?: Partial<AuthSession['user']>;
  password?: string;
}) {
  const user = userEvent.setup();
  const session = mockSession(options?.sessionOverrides);

  vi.mocked(api.authenticate).mockResolvedValue(toLoginResponse(session));

  if (options?.initialPath) {
    window.history.pushState({}, '', options.initialPath);
  }

  render(<App />);

  await user.type(await screen.findByLabelText('Email'), session.user.email);
  await user.type(await screen.findByLabelText('Senha'), options?.password ?? 'SenhaAlterada@123');
  await user.click(screen.getByRole('button', { name: /entrar/i }));

  return { user, session };
}

export async function openUsersModule(user: ReturnType<typeof userEvent.setup>) {
  expect(await screen.findByRole('heading', { name: 'Painel inicial' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /^usuários/i }));
  expect(window.location.pathname).toBe('/usuarios');
}

export async function openPatientsModule(user: ReturnType<typeof userEvent.setup>) {
  expect(await screen.findByRole('heading', { name: 'Painel inicial' })).toBeInTheDocument();
  const entry = screen.getByRole('button', { name: /^pacientes/i });
  await user.click(entry);
  // Administrador: "Pacientes - Cirurgias" é um accordion (Cadastro de Pacientes, Auditoria).
  if (entry.hasAttribute('aria-expanded')) await user.click(screen.getByRole('button', { name: /^cadastro de pacientes/i }));
  expect(window.location.pathname).toBe('/pacientes');
}
