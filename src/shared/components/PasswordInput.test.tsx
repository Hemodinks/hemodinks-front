import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { PasswordInput } from './PasswordInput';

function renderPassword(warnCapsLock: boolean) {
  render(<PasswordInput id="senha" label="Senha" value="" onChange={() => {}} autoComplete="current-password" maxLength={128}
    warnCapsLock={warnCapsLock} />);
  return screen.getByLabelText('Senha');
}

it('avisa quando o Caps Lock está ativado e some ao desligar ou sair do campo', () => {
  const input = renderPassword(true);
  fireEvent.keyUp(input, { key: 'A', modifierCapsLock: true });
  expect(screen.getByText('Caps Lock está ativado.')).toBeVisible();
  expect(input).toHaveAccessibleDescription('Caps Lock está ativado.');

  fireEvent.keyUp(input, { key: 'a', modifierCapsLock: false });
  expect(screen.queryByText('Caps Lock está ativado.')).not.toBeInTheDocument();

  fireEvent.keyUp(input, { key: 'A', modifierCapsLock: true });
  fireEvent.blur(input);
  expect(screen.queryByText('Caps Lock está ativado.')).not.toBeInTheDocument();
});

it('sem warnCapsLock não mostra o aviso', () => {
  const input = renderPassword(false);
  fireEvent.keyUp(input, { key: 'A', modifierCapsLock: true });
  expect(screen.queryByText('Caps Lock está ativado.')).not.toBeInTheDocument();
});
