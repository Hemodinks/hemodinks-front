import { del, get, post } from '../../services/api';

// #460: avisos da agenda neste dispositivo por Web Push. O aviso chega sem conteúdo; o service worker mostra
// texto genérico e abre a agenda. A inscrição fica na API por usuário e clínica ativa.
export type DevicePushState = 'unsupported' | 'unavailable' | 'denied' | 'off' | 'on';

const READY_TIMEOUT_MS = 5_000;

export function isPushSupported(win: Window = window) {
  return 'serviceWorker' in win.navigator && 'PushManager' in win && 'Notification' in win;
}

// #386: no iPhone/iPad (iOS 16.4+) o Web Push só existe com o HemoDinks instalado na tela de início; no Safari comum
// não há PushManager. Retorna true só nesse caso: iOS/iPadOS com versão que suporta push, fora do modo instalado e
// sem suporte agora. Versões antigas e outros navegadores sem push continuam sem o cartão.
export function needsIosHomeScreenInstall(win: Window = window) {
  if (isPushSupported(win)) return false;
  const nav = win.navigator as Navigator & { standalone?: boolean };
  const ua = nav.userAgent;
  // iPadOS 13+ se apresenta como Mac; o toque múltiplo separa o iPad de um Mac de verdade.
  const isIos = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1);
  if (!isIos) return false;
  const installed = nav.standalone === true || win.matchMedia?.('(display-mode: standalone)').matches === true;
  if (installed) return false;
  const version = /OS (\d+)_(\d+)/.exec(ua) ?? /Version\/(\d+)\.(\d+)/.exec(ua);
  if (!version) return false;
  const [major, minor] = [Number(version[1]), Number(version[2])];
  return major > 16 || (major === 16 && minor >= 4);
}

export async function getPushPublicKey(token: string): Promise<string | null> {
  const result = await get<{ chavePublica?: string } | undefined>('/api/push/chave-publica', token);
  return typeof result?.chavePublica === 'string' && result.chavePublica ? result.chavePublica : null;
}

export function base64UrlToBytes(value: string) {
  const base64 = (value + '='.repeat((4 - (value.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
  return bytes;
}

async function getRegistration(): Promise<ServiceWorkerRegistration | null> {
  const existing = await navigator.serviceWorker.getRegistration();
  if (existing) return existing;
  // O worker é registrado após o carregamento (só em produção); espera um pouco antes de desistir.
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((resolve) => { setTimeout(() => resolve(null), READY_TIMEOUT_MS); }),
  ]);
}

export async function getCurrentPushSubscription() {
  if (!isPushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return registration ? registration.pushManager.getSubscription() : null;
}

// #469: depois da troca do par VAPID a inscrição antiga continua no navegador, mas o serviço de push recusa (403)
// avisos assinados pela chave nova. Se o navegador não expõe a chave da inscrição, não há como comparar: vale como atual.
export function subscriptionMatchesKey(subscription: PushSubscription, publicKey: string) {
  const current = subscription.options?.applicationServerKey;
  if (!current) return true;
  const expected = base64UrlToBytes(publicKey);
  const actual = new Uint8Array(current);
  return actual.length === expected.length && actual.every((byte, index) => byte === expected[index]);
}

export async function enableDevicePush(token: string, publicKey: string): Promise<DevicePushState> {
  if (!isPushSupported()) return 'unsupported';
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off';
  const registration = await getRegistration();
  if (!registration) return 'unavailable';
  let subscription = await registration.pushManager.getSubscription();
  if (subscription && !subscriptionMatchesKey(subscription, publicKey)) {
    const staleEndpoint = subscription.endpoint;
    await subscription.unsubscribe().catch(() => false);
    await del<void>('/api/push/inscricoes', token, {}, { endpoint: staleEndpoint }).catch(() => undefined);
    subscription = null;
  }
  subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(publicKey) });
  try {
    await post<void>('/api/push/inscricoes', { endpoint: subscription.endpoint }, token);
  } catch (error) {
    await subscription.unsubscribe().catch(() => false);
    throw error;
  }
  return 'on';
}

export async function disableDevicePush(token: string): Promise<DevicePushState> {
  const subscription = await getCurrentPushSubscription();
  if (!subscription) return 'off';
  const endpoint = subscription.endpoint;
  await subscription.unsubscribe().catch(() => false);
  await del<void>('/api/push/inscricoes', token, {}, { endpoint }).catch(() => undefined);
  return 'off';
}

// Ao sair: o dispositivo deixa de receber avisos (o serviço de push passa a recusar e a API remove a inscrição).
export function unsubscribeDevicePushOnLogout() {
  if (!isPushSupported()) return;
  void getCurrentPushSubscription().then((subscription) => subscription?.unsubscribe()).catch(() => undefined);
}
