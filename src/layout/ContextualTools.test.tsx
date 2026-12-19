import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TutorialProvider } from '../features/tutorials/TutorialProvider';
import { ContextualTools } from './ContextualTools';

const preference = vi.hoisted(() => ({ visible: true, setVisible: vi.fn() }));
vi.mock('../features/calculator/CalculatorPreferenceProvider', () => ({ useCalculatorPreference: () => preference }));
vi.mock('../features/calculator/Calculator', () => ({ Calculator: () => <section aria-label="Calculadora"><button type="button">Limpar</button></section> }));
function tools() {
  return <TutorialProvider activeView="patients" allowedTutorialIds={[]}><ContextualTools activeView="patients" /></TutorialProvider>;
}
describe('ferramentas laterais da tela', () => {
  it('recolhe ao rolar para baixo ou digitar num campo e volta ao rolar para cima', () => {
    preference.visible = true;
    render(<><input aria-label="Campo da tela" />{tools()}</>);
    const rail = screen.getByRole('complementary', { name: 'Ajuda contextual' });
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 5000 });
    const rolar = (y: number) => act(() => { window.scrollY = y; window.dispatchEvent(new Event('scroll')); });
    rolar(400);
    expect(rail).toHaveClass('is-recolhido');
    rolar(300);
    expect(rail).not.toHaveClass('is-recolhido');
    fireEvent.focusIn(screen.getByRole('textbox', { name: 'Campo da tela' }));
    expect(rail).toHaveClass('is-recolhido');
    fireEvent.focusOut(screen.getByRole('textbox', { name: 'Campo da tela' }));
    expect(rail).not.toHaveClass('is-recolhido');
    fireEvent.click(screen.getByRole('button', { name: 'Abrir calculadora' }));
    rolar(900);
    fireEvent.click(screen.getByRole('button', { name: 'Fechar calculadora' }));
    expect(screen.getByRole('button', { name: 'Abrir calculadora' })).toBeVisible();
    expect(rail).not.toHaveClass('is-recolhido');
    rolar(0);
  });
  it('com visualViewport, recolhe no campo só quando o teclado virtual abre (#452)', () => {
    preference.visible = true;
    const viewport = Object.assign(new EventTarget(), { height: window.innerHeight });
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
    try {
      render(<><textarea aria-label="Mensagem" />{tools()}</>);
      const rail = screen.getByRole('complementary', { name: 'Ajuda contextual' });
      const campo = screen.getByRole('textbox', { name: 'Mensagem' });
      fireEvent.focusIn(campo);
      expect(rail).not.toHaveClass('is-recolhido');
      act(() => { viewport.height = Math.round(window.innerHeight * 0.5); viewport.dispatchEvent(new Event('resize')); });
      expect(rail).toHaveClass('is-recolhido');
      act(() => { viewport.height = window.innerHeight; viewport.dispatchEvent(new Event('resize')); });
      expect(rail).not.toHaveClass('is-recolhido');
      act(() => { viewport.height = Math.round(window.innerHeight * 0.5); viewport.dispatchEvent(new Event('resize')); });
      fireEvent.focusOut(campo);
      expect(rail).not.toHaveClass('is-recolhido');
    } finally {
      Reflect.deleteProperty(window, 'visualViewport');
    }
  });
  it('alterna painéis exclusivos, fecha no mesmo botão e devolve foco por Escape', async () => {
    const user = userEvent.setup();
    render(tools());
    const calculator = screen.getByRole('button', { name: 'Abrir calculadora' });
    const help = screen.getByRole('button', { name: 'Como usar: abrir ajuda de Pacientes - Cirurgias' });
    expect(calculator).toHaveAttribute('aria-expanded', 'false');
    await user.click(calculator);
    expect(screen.getByRole('button', { name: 'Fechar calculadora' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('region', { name: 'Calculadora' })).toBeVisible();
    await user.click(help);
    expect(screen.queryByRole('region', { name: 'Calculadora' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Pacientes - Cirurgias' })).toBeVisible();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Como usar: abrir ajuda de Pacientes - Cirurgias' })).toHaveFocus();
    await user.click(calculator);
    await user.click(screen.getByRole('button', { name: 'Fechar calculadora' }));
    expect(calculator).toHaveAttribute('aria-expanded', 'false');
  });
  it('oculta e fecha imediatamente ao desabilitar; reabilita fechado', async () => {
    preference.visible = true;
    const user = userEvent.setup();
    const { rerender } = render(tools());
    await user.click(screen.getByRole('button', { name: 'Abrir calculadora' }));
    preference.visible = false;
    rerender(tools());
    expect(screen.queryByRole('button', { name: 'Fechar calculadora' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Calculadora' })).not.toBeInTheDocument();
    preference.visible = true;
    rerender(tools());
    expect(screen.getByRole('button', { name: 'Abrir calculadora' })).toHaveAttribute('aria-expanded', 'false');
  });
});
