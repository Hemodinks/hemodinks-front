import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PushSettingsCard } from './PushSettingsCard';
import * as devicePush from './devicePush';

vi.mock('./devicePush', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./devicePush')>()),
  isPushSupported: vi.fn(), needsIosHomeScreenInstall: vi.fn(), getPushPublicKey: vi.fn(), getCurrentPushSubscription: vi.fn(),
  enableDevicePush: vi.fn(), disableDevicePush: vi.fn(),
}));

describe('PushSettingsCard (#460)', () => {
  beforeEach(() => {
    vi.stubGlobal('Notification', { permission: 'default' });
    vi.mocked(devicePush.isPushSupported).mockReturnValue(true);
    vi.mocked(devicePush.needsIosHomeScreenInstall).mockReturnValue(false);
    vi.mocked(devicePush.getPushPublicKey).mockResolvedValue('PUBLIC');
    vi.mocked(devicePush.getCurrentPushSubscription).mockResolvedValue(null);
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

  it('ativa e desativa as notificações deste dispositivo', async () => {
    vi.mocked(devicePush.enableDevicePush).mockResolvedValue('on');
    vi.mocked(devicePush.disableDevicePush).mockResolvedValue('off');
    render(<PushSettingsCard token="t" />);

    const checkbox = await screen.findByRole('checkbox', { name: 'Receber avisos da agenda neste dispositivo' });
    expect(checkbox).not.toBeChecked();
    await userEvent.click(checkbox);
    expect(devicePush.enableDevicePush).toHaveBeenCalledWith('t', 'PUBLIC');
    expect(checkbox).toBeChecked();
    await userEvent.click(checkbox);
    expect(devicePush.disableDevicePush).toHaveBeenCalledWith('t');
    expect(checkbox).not.toBeChecked();
  });

  it('mostra desligado quando a inscrição do dispositivo é de um par VAPID anterior (#469)', async () => {
    vi.mocked(devicePush.getPushPublicKey).mockResolvedValue('BAED');
    vi.mocked(devicePush.getCurrentPushSubscription).mockResolvedValue({
      endpoint: 'https://push/antiga',
      options: { applicationServerKey: devicePush.base64UrlToBytes('BAEC').buffer },
    } as unknown as PushSubscription);
    render(<PushSettingsCard token="t" />);

    expect(await screen.findByRole('checkbox', { name: 'Receber avisos da agenda neste dispositivo' })).not.toBeChecked();
  });

  it('some sem suporte, sem chave na API ou sem acesso', async () => {
    vi.mocked(devicePush.getPushPublicKey).mockResolvedValueOnce(null);
    const { container, unmount } = render(<PushSettingsCard token="t" />);
    await vi.waitFor(() => expect(container).toBeEmptyDOMElement());
    unmount();

    vi.mocked(devicePush.getPushPublicKey).mockRejectedValueOnce(new Error('403'));
    const second = render(<PushSettingsCard token="t" />);
    await vi.waitFor(() => expect(second.container).toBeEmptyDOMElement());
    second.unmount();

    vi.mocked(devicePush.isPushSupported).mockReturnValue(false);
    const third = render(<PushSettingsCard token="t" />);
    expect(third.container).toBeEmptyDOMElement();
  });

  it('mostra mensagem em português quando o navegador recusa a inscrição', async () => {
    vi.mocked(devicePush.enableDevicePush)
      .mockRejectedValue(new DOMException('Registration failed - permission denied', 'NotAllowedError'));
    render(<PushSettingsCard token="t" />);

    await userEvent.click(await screen.findByRole('checkbox', { name: 'Receber avisos da agenda neste dispositivo' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Este navegador não permitiu ativar os avisos. Verifique a permissão de notificações ou tente outro navegador.');
    expect(screen.queryByText(/Registration failed/)).not.toBeInTheDocument();
  });

  it('explica quando o navegador bloqueou as notificações', async () => {
    vi.stubGlobal('Notification', { permission: 'denied' });
    render(<PushSettingsCard token="t" />);
    expect(await screen.findByText(/bloqueadas neste navegador/)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('no iPhone fora da tela de início explica como instalar em vez de sumir (#386)', async () => {
    vi.mocked(devicePush.isPushSupported).mockReturnValue(false);
    vi.mocked(devicePush.needsIosHomeScreenInstall).mockReturnValue(true);
    render(<PushSettingsCard token="t" />);

    expect(await screen.findByText(/adicione o HemoDinks à tela de início/)).toHaveTextContent(
      'toque em Compartilhar e depois em Adicionar à Tela de Início');
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(devicePush.getCurrentPushSubscription).not.toHaveBeenCalled();
  });

  it('no iPhone sem chave VAPID na API o cartão continua oculto (#386)', async () => {
    vi.mocked(devicePush.isPushSupported).mockReturnValue(false);
    vi.mocked(devicePush.needsIosHomeScreenInstall).mockReturnValue(true);
    vi.mocked(devicePush.getPushPublicKey).mockResolvedValue(null);
    const { container } = render(<PushSettingsCard token="t" />);
    await vi.waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});
