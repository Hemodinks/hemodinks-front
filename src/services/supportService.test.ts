import { expect, it, vi } from 'vitest';
import { get, post, upload } from './api';
import { getPlatformNotifications, markPlatformNotificationsAsRead, sendSupportMessage } from './supportService';

vi.mock('./api', () => ({ get: vi.fn(), post: vi.fn(), upload: vi.fn() }));

it('envia a mensagem como multipart só com tipo, assunto, mensagem e anexos (sem nome ou email)', () => {
  const print = new File(['png'], 'print.png', { type: 'image/png' });
  const log = new File(['linha'], 'erro.log', { type: 'text/plain' });
  sendSupportMessage({ tipo: 'duvida', assunto: 'Erro', mensagem: 'Detalhes do erro.', anexos: [print, log] }, 'token');

  expect(upload).toHaveBeenCalledWith('/api/suporte/mensagens', expect.any(FormData), 'token');
  const form = vi.mocked(upload).mock.calls[0][1];
  expect(form.get('tipo')).toBe('duvida');
  expect(form.get('assunto')).toBe('Erro');
  expect(form.get('mensagem')).toBe('Detalhes do erro.');
  expect(form.getAll('anexos').map((file) => (file as File).name)).toEqual(['print.png', 'erro.log']);
  expect(form.has('nome')).toBe(false);
  expect(form.has('email')).toBe(false);
});

it('consulta e marca como lidos os avisos da plataforma', () => {
  getPlatformNotifications('token');
  expect(get).toHaveBeenCalledWith('/api/platform/notificacoes', 'token');
  markPlatformNotificationsAsRead('token');
  expect(post).toHaveBeenCalledWith('/api/platform/notificacoes/marcar-lidas', undefined, 'token');
});
