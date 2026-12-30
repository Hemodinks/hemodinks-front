import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../services', () => ({ sendUsageEvents: vi.fn(async () => undefined) }));

import { sendUsageEvents } from '../../services';
import { USAGE_FLUSH_INTERVAL_MS, configureUsageTracking, flushUsage, screenUsageKey, stopUsageTracking, trackScreen, trackUsage } from './usageTracker';

const send = vi.mocked(sendUsageEvents);

describe('usage tracker', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    send.mockReset();
    send.mockResolvedValue(undefined);
  });
  afterEach(() => {
    configureUsageTracking(null);
    vi.useRealTimers();
  });

  it('does nothing without an eligible session', async () => {
    trackUsage('acao:calculadora');
    await flushUsage();
    await vi.advanceTimersByTimeAsync(USAGE_FLUSH_INTERVAL_MS);
    expect(send).not.toHaveBeenCalled();
  });

  it('groups events by key and sends one batch after the interval with the current token', async () => {
    let token = 'old';
    configureUsageTracking(() => token);
    trackUsage('acao:calculadora');
    trackUsage('acao:calculadora');
    trackUsage('tela:pacientes');
    token = 'renewed';
    expect(send).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(USAGE_FLUSH_INTERVAL_MS);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith([{ chave: 'acao:calculadora', quantidade: 2 }, { chave: 'tela:pacientes', quantidade: 1 }], 'renewed');
    // Sem evento novo, não há envio (o timer não mantém a sessão viva sozinho).
    await vi.advanceTimersByTimeAsync(USAGE_FLUSH_INTERVAL_MS * 3);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('caps the quantity per key and sends when the tab is hidden', async () => {
    configureUsageTracking(() => 'token');
    for (let index = 0; index < 80; index += 1) trackUsage('acao:como-usar');
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    await vi.waitFor(() => expect(send).toHaveBeenCalledWith([{ chave: 'acao:como-usar', quantidade: 50 }], 'token'));
  });

  it('does not count the same screen twice in a row within two seconds', async () => {
    configureUsageTracking(() => 'token');
    trackScreen('tela:agenda', 1_000);
    trackScreen('tela:agenda', 1_500);
    trackScreen('tela:pacientes', 1_600);
    trackScreen('tela:agenda', 1_700);
    trackScreen(null, 1_800);
    await flushUsage();
    expect(send).toHaveBeenCalledWith([{ chave: 'tela:agenda', quantidade: 2 }, { chave: 'tela:pacientes', quantidade: 1 }], 'token');
  });

  it('stops sending after consecutive failures until the next session', async () => {
    send.mockRejectedValue(new Error('Operação não permitida.'));
    configureUsageTracking(() => 'token');
    for (let attempt = 0; attempt < 3; attempt += 1) {
      trackUsage('tela:relatorios');
      await flushUsage();
    }
    expect(send).toHaveBeenCalledTimes(3);
    trackUsage('tela:relatorios');
    await flushUsage();
    await vi.advanceTimersByTimeAsync(USAGE_FLUSH_INTERVAL_MS);
    expect(send).toHaveBeenCalledTimes(3);

    send.mockResolvedValue(undefined);
    configureUsageTracking(() => 'next-session');
    trackUsage('tela:relatorios');
    await flushUsage();
    expect(send).toHaveBeenLastCalledWith([{ chave: 'tela:relatorios', quantidade: 1 }], 'next-session');
  });

  it('keeps counting when tracking is stopped and started again right away (remount, clinic switch)', async () => {
    configureUsageTracking(() => 'first');
    trackUsage('tela:painel-inicial');
    stopUsageTracking();
    configureUsageTracking(() => 'second');
    await Promise.resolve();
    await Promise.resolve();
    expect(send).toHaveBeenCalledWith([{ chave: 'tela:painel-inicial', quantidade: 1 }], 'first');

    trackUsage('tela:pacientes');
    await vi.advanceTimersByTimeAsync(USAGE_FLUSH_INTERVAL_MS);
    expect(send).toHaveBeenLastCalledWith([{ chave: 'tela:pacientes', quantidade: 1 }], 'second');
  });

  it('maps menu screens and leaves Options to its tabs', () => {
    expect(screenUsageKey('dashboard', 'list')).toBe('tela:painel-inicial');
    expect(screenUsageKey('patients', 'form')).toBe('tela:pacientes-formulario');
    expect(screenUsageKey('patients', 'list')).toBe('tela:pacientes');
    expect(screenUsageKey('profile', 'form')).toBe('tela:meu-cadastro');
    expect(screenUsageKey('settings', 'list')).toBeNull();
  });
});
