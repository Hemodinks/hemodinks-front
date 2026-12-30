import { afterEach, expect, it, vi } from 'vitest';
import { setUsageSignalListener, withUsageSignal } from './usageSignal';

afterEach(() => setUsageSignalListener(null));

it('avisa o salvamento só depois da resposta de sucesso e devolve o resultado', async () => {
  const listener = vi.fn();
  setUsageSignalListener(listener);
  await expect(withUsageSignal(Promise.resolve({ id: 7 }), 'acao:salvar-paciente')).resolves.toEqual({ id: 7 });
  expect(listener).toHaveBeenCalledWith('acao:salvar-paciente');

  listener.mockClear();
  await expect(withUsageSignal(Promise.reject(new Error('409')), 'acao:salvar-usuario')).rejects.toThrow('409');
  expect(listener).not.toHaveBeenCalled();
});

it('não faz nada sem ouvinte registrado', async () => {
  await expect(withUsageSignal(Promise.resolve('ok'), 'acao:salvar-grupo-medico')).resolves.toBe('ok');
});
