import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PopoverMenu } from './PopoverMenu';

function Harness({ onFirst = vi.fn(), onSecond = vi.fn() }: { onFirst?: () => void; onSecond?: () => void }) {
  return <div className="app-shell">
    <PopoverMenu label="Mais ações" trigger="⋯" panelLabel="Ações">
      <button type="button" onClick={onFirst}>Primeira</button>
      <button type="button" onClick={onSecond}>Segunda</button>
    </PopoverMenu>
    <button type="button">Depois</button>
  </div>;
}

describe('PopoverMenu', () => {
  it('abre pelo teclado, foca o primeiro item, executa a ação e devolve o foco ao acionador', async () => {
    const user = userEvent.setup();
    const onSecond = vi.fn();
    render(<Harness onSecond={onSecond} />);
    const trigger = screen.getByRole('button', { name: 'Mais ações' });
    trigger.focus();
    await user.keyboard('{Enter}');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const panel = screen.getByRole('group', { name: 'Ações' });
    expect(within(panel).getByRole('button', { name: 'Primeira' })).toHaveFocus();
    await user.tab();
    expect(within(panel).getByRole('button', { name: 'Segunda' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onSecond).toHaveBeenCalledOnce();
    expect(screen.queryByRole('group', { name: 'Ações' })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('Tab no último item fecha e volta ao acionador; clique fora fecha sem roubar o foco', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const trigger = screen.getByRole('button', { name: 'Mais ações' });
    await user.click(trigger);
    await user.tab();
    await user.tab();
    expect(screen.queryByRole('group', { name: 'Ações' })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    await user.click(trigger);
    await user.click(screen.getByRole('button', { name: 'Depois' }));
    expect(screen.queryByRole('group', { name: 'Ações' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Depois' })).toHaveFocus();
  });

  it('o painel fica dentro do .app-shell (herda as cores do tema)', async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Mais ações' }));
    expect(container.querySelector('.app-shell')).toContainElement(screen.getByRole('group', { name: 'Ações' }));
  });
});
