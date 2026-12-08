import { afterEach, describe, expect, it, vi } from 'vitest';
import * as api from '../../services/api';
import { base64UrlToBytes, enableDevicePush, subscriptionMatchesKey } from './devicePush';

vi.mock('../../services/api', () => ({ get: vi.fn(), post: vi.fn().mockResolvedValue(undefined), del: vi.fn().mockResolvedValue(undefined) }));

const OLD_KEY = 'BAEC';
const NEW_KEY = 'BAED';

function fakeSubscription(endpoint: string, key: string | null) {
  return {
    endpoint,
    options: { applicationServerKey: key ? base64UrlToBytes(key).buffer : null },
    unsubscribe: vi.fn().mockResolvedValue(true),
  } as unknown as PushSubscription & { unsubscribe: ReturnType<typeof vi.fn> };
}

function stubBrowser(existing: PushSubscription | null, created: PushSubscription) {
  const pushManager = { getSubscription: vi.fn().mockResolvedValue(existing), subscribe: vi.fn().mockResolvedValue(created) };
  vi.stubGlobal('Notification', { requestPermission: vi.fn().mockResolvedValue('granted') });
  vi.stubGlobal('PushManager', function PushManager() {});
  Object.defineProperty(window.navigator, 'serviceWorker', {
    configurable: true,
    value: { getRegistration: vi.fn().mockResolvedValue({ pushManager }) },
  });
  return pushManager;
}

describe('devicePush', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    Reflect.deleteProperty(window.navigator, 'serviceWorker');
  });

  it('converte a chave pública VAPID de base64url', () => {
    expect(Array.from(base64UrlToBytes('BAEC_-8'))).toEqual([4, 1, 2, 255, 239]);
  });

  it('compara a chave da inscrição com a chave atual da API (#469)', () => {
    expect(subscriptionMatchesKey(fakeSubscription('https://push/a', OLD_KEY), OLD_KEY)).toBe(true);
    expect(subscriptionMatchesKey(fakeSubscription('https://push/a', OLD_KEY), NEW_KEY)).toBe(false);
    expect(subscriptionMatchesKey(fakeSubscription('https://push/a', null), NEW_KEY)).toBe(true);
  });

  it('reaproveita a inscrição criada com a chave atual', async () => {
    const current = fakeSubscription('https://push/atual', NEW_KEY);
    const pushManager = stubBrowser(current, fakeSubscription('https://push/nova', NEW_KEY));

    await expect(enableDevicePush('t', NEW_KEY)).resolves.toBe('on');

    expect(pushManager.subscribe).not.toHaveBeenCalled();
    expect(api.del).not.toHaveBeenCalled();
    expect(api.post).toHaveBeenCalledWith('/api/push/inscricoes', { endpoint: 'https://push/atual' }, 't');
  });

  it('depois da troca do par VAPID troca a inscrição antiga por uma nova (#469)', async () => {
    const stale = fakeSubscription('https://push/antiga', OLD_KEY);
    const created = fakeSubscription('https://push/nova', NEW_KEY);
    const pushManager = stubBrowser(stale, created);

    await expect(enableDevicePush('t', NEW_KEY)).resolves.toBe('on');

    expect(stale.unsubscribe).toHaveBeenCalled();
    expect(api.del).toHaveBeenCalledWith('/api/push/inscricoes', 't', {}, { endpoint: 'https://push/antiga' });
    expect(pushManager.subscribe).toHaveBeenCalledWith({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(NEW_KEY) });
    expect(api.post).toHaveBeenCalledWith('/api/push/inscricoes', { endpoint: 'https://push/nova' }, 't');
  });
});
