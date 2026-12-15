import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TutorialProvider, useTutorials } from './TutorialProvider';
import { agreedValuesTutorial } from './configs/agreedValuesTutorial';

const drive = vi.fn();
vi.mock('driver.js', () => ({ driver: () => ({ drive, destroy: vi.fn(), isActive: () => true }) }));
vi.mock('driver.js/dist/driver.css', () => ({}));

function StartButton() {
  const { startTutorial } = useTutorials();
  return <button type="button" onClick={() => startTutorial('agreed-values')}>Iniciar</button>;
}

const tree = (ready: boolean, view: 'billingHistory' | 'dashboard' = 'billingHistory') => (
  <TutorialProvider activeView={view} allowedTutorialIds={['agreed-values']}>
    <StartButton />
    {ready && <button type="button" data-tour="history-tab-agreed">Pago x combinado</button>}
  </TutorialProvider>
);

const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

describe('início do tutorial com a tela ainda carregando', () => {
  beforeEach(async () => {
    expect(agreedValuesTutorial.steps[0].target).toBe('[data-tour="history-tab-agreed"]');
    await Promise.all([import('driver.js'), import('./tutorialRegistry')]);
    drive.mockClear();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it('espera a área aparecer e começa a missão', async () => {
    const { rerender } = render(tree(false));
    fireEvent.click(screen.getByText('Iniciar'));
    await advance(1000);
    expect(drive).not.toHaveBeenCalled();
    expect(screen.queryByRole('status')).toBeNull();

    rerender(tree(true));
    await advance(200);
    expect(drive).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('avisa quando a área não aparece', async () => {
    render(tree(false));
    fireEvent.click(screen.getByText('Iniciar'));
    await advance(5000);
    expect(drive).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('Não encontramos a área');
  });

  it('desiste sem aviso quando a pessoa sai da tela', async () => {
    const { rerender } = render(tree(false));
    fireEvent.click(screen.getByText('Iniciar'));
    await advance(500);
    rerender(tree(false, 'dashboard'));
    await advance(5000);
    expect(drive).not.toHaveBeenCalled();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
