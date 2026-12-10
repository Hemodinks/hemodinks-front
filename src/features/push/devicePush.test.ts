import { afterEach, describe, expect, it, vi } from 'vitest';
import * as api from '../../services/api';
import { base64UrlToBytes, enableDevicePush, needsIosHomeScreenInstall, subscriptionMatchesKey } from './devicePush';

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

describe('needsIosHomeScreenInstall (#386)', () => {
  const IPHONE_17 = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
  const IPHONE_15 = 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.7 Mobile/15E148 Safari/604.1';
  const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15';
  const DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

  // Janela mínima: no Safari fora da tela de início não há PushManager; instalado, ele existe.
  function fakeWindow(userAgent: string, options: { installed?: boolean; push?: boolean; maxTouchPoints?: number } = {}) {
    const { installed = false, push = installed, maxTouchPoints = 5 } = options;
    const navigator: Record<string, unknown> = { userAgent, maxTouchPoints, standalone: installed };
    if (push) navigator.serviceWorker = {};
    return {
      navigator,
      ...(push ? { PushManager: class {}, Notification: class {} } : {}),
      matchMedia: (query: string) => ({ matches: installed && query === '(display-mode: standalone)' }),
    } as unknown as Window;
  }

  it('iPhone com iOS 16.4+ fora da tela de início: precisa instalar', () => {
    expect(needsIosHomeScreenInstall(fakeWindow(IPHONE_17))).toBe(true);
  });

  it('iPhone instalado na tela de início: não mostra a orientação', () => {
    expect(needsIosHomeScreenInstall(fakeWindow(IPHONE_17, { installed: true }))).toBe(false);
    // Mesmo se o navegador ainda não expuser o PushManager, o modo instalado já basta para não orientar.
    expect(needsIosHomeScreenInstall(fakeWindow(IPHONE_17, { installed: true, push: false }))).toBe(false);
  });

  it('desktop sem push não recebe a orientação do iPhone', () => {
    expect(needsIosHomeScreenInstall(fakeWindow(DESKTOP))).toBe(false);
    expect(needsIosHomeScreenInstall(fakeWindow(IPAD, { maxTouchPoints: 0 }))).toBe(false);
  });

  it('iPad (identificado como Mac com toque) também precisa instalar; iOS sem suporte a push não', () => {
    expect(needsIosHomeScreenInstall(fakeWindow(IPAD))).toBe(true);
    expect(needsIosHomeScreenInstall(fakeWindow(IPHONE_15))).toBe(false);
  });
});
