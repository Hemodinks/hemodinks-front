import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from '../../services/api';
import * as services from '../../services/supportService';
import type { AuthSession } from '../../types';
import { SupportMessageDialog } from './SupportMessageDialog';

vi.mock('../../services/supportService', () => ({ sendSupportMessage: vi.fn() }));

const session = { token: 'token', user: { id: 7, nome: 'Dra. Ana', email: 'ana@clinica.test', perfilId: 2 } } as AuthSession;

// Com chaves: um beforeEach que retorna função vira rotina de limpeza no Vitest (chamaria a simulação).
beforeEach(() => { vi.mocked(services.sendSupportMessage).mockReset(); });

it('mostra nome e email da sessão, envia tipo, assunto, mensagem e anexos e confirma o envio', async () => {
  const user = userEvent.setup();
  vi.mocked(services.sendSupportMessage).mockResolvedValue({ message: 'ok', anexos: 1 });
  const onClose = vi.fn();
  render(<SupportMessageDialog session={session} onClose={onClose} />);

  expect(screen.getByRole('dialog', { name: 'Deixe sua mensagem' })).toBeInTheDocument();
  expect(screen.getByText('Dra. Ana')).toBeVisible();
  expect(screen.getByText('ana@clinica.test')).toBeVisible();
  expect(screen.getByRole('radio', { name: 'Dúvida' })).toBeChecked();

  await user.click(screen.getByRole('radio', { name: 'Reclamação' }));
  await user.type(screen.getByLabelText('Assunto'), 'Erro ao salvar');
  await user.type(screen.getByLabelText('Mensagem'), 'O cadastro não salva e aparece um erro.');
  const print = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'print.png', { type: 'image/png' });
  await user.upload(screen.getByLabelText(/Anexar arquivos/), print);
  expect(screen.getByRole('list', { name: 'Anexos' })).toHaveTextContent('print.png');

  await user.click(screen.getByRole('button', { name: 'Enviar mensagem' }));
  await waitFor(() => expect(services.sendSupportMessage).toHaveBeenCalledWith(
    { tipo: 'reclamacao', assunto: 'Erro ao salvar', mensagem: 'O cadastro não salva e aparece um erro.', anexos: [print] }, 'token'));
  expect(await screen.findByText('Mensagem enviada')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Fechar' }));
  expect(onClose).toHaveBeenCalled();
});

it('valida antes de enviar e recusa anexo de tipo não permitido', async () => {
  const user = userEvent.setup({ applyAccept: false });
  render(<SupportMessageDialog session={session} onClose={vi.fn()} />);
  await user.click(screen.getByRole('button', { name: 'Enviar mensagem' }));
  expect(screen.getByRole('alert')).toHaveTextContent('assunto');
  await user.upload(screen.getByLabelText(/Anexar arquivos/), new File(['MZ'], 'programa.exe'));
  expect(screen.getByRole('alert')).toHaveTextContent('programa.exe');
  expect(screen.queryByRole('list', { name: 'Anexos' })).not.toBeInTheDocument();
  expect(services.sendSupportMessage).not.toHaveBeenCalled();
});

it('explica o limite de envios quando a API responde 429', async () => {
  const user = userEvent.setup();
  vi.mocked(services.sendSupportMessage).mockRejectedValue(new ApiError('rate_limited', 429));
  render(<SupportMessageDialog session={session} onClose={vi.fn()} />);
  await user.type(screen.getByLabelText('Assunto'), 'Pergunta');
  await user.type(screen.getByLabelText('Mensagem'), 'Mensagem com tamanho suficiente.');
  await user.click(screen.getByRole('button', { name: 'Enviar mensagem' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('várias mensagens em pouco tempo');
});
