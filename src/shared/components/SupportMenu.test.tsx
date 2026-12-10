import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SupportMenu } from './SupportMenu';
import { buildSupportMailto, createSupportCode, SUPPORT_EMAIL } from '../support';

const decode = (href: string | null) => decodeURIComponent(href ?? '');

describe('buildSupportMailto', () => {
  it('leva tela, clínica, perfil, data, versão e navegador, e só o que foi passado', () => {
    const mailto = decode(buildSupportMailto({ screen: 'Relatórios', clinic: 'Clínica Alfa', profile: 'Administrador',
      details: ['Código do erro: ERR-ABC234'] }, new Date(2026, 11, 2, 14, 5, 9)));
    expect(mailto.startsWith(`mailto:${SUPPORT_EMAIL}?subject=Suporte HemoDinks — Relatórios&body=`)).toBe(true);
    expect(mailto).toContain('Tela: Relatórios');
    expect(mailto).toContain('Clínica: Clínica Alfa');
    expect(mailto).toContain('Perfil: Administrador');
    expect(mailto).toContain('Código do erro: ERR-ABC234');
    expect(mailto).toContain('Data e hora: 02/12/2026');
    expect(mailto).toMatch(/Versão do sistema: .+/);
    expect(mailto).toMatch(/Navegador: .+/);
    expect(mailto).toContain('O que você estava tentando fazer?');
  });

  it('omite clínica e perfil quando não há sessão', () => {
    const mailto = decode(buildSupportMailto({ screen: 'Login' }));
    expect(mailto).not.toContain('Clínica:');
    expect(mailto).not.toContain('Perfil:');
  });

  it('gera códigos curtos sem caracteres ambíguos', () => {
    const codes = Array.from({ length: 50 }, createSupportCode);
    codes.forEach((code) => expect(code).toMatch(/^ERR-[A-HJ-NP-Z2-9]{6}$/));
    expect(new Set(codes).size).toBeGreaterThan(45);
  });
});

describe('SupportMenu', () => {
  it('abre o painel com horário, email com contexto, cópia do endereço e tutoriais', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    const onOpenTutorials = vi.fn();
    render(<SupportMenu trigger="Falar com o suporte" getContext={() => ({ screen: 'Agenda e notificações', clinic: 'Clínica Alfa' })}
      onOpenTutorials={onOpenTutorials} />);

    await user.click(screen.getByRole('button', { name: 'Falar com o suporte' }));
    const panel = screen.getByRole('group', { name: 'Suporte' });
    // Conteúdo carregado sob demanda; ao chegar, o foco vai para a primeira ação.
    const mail = await within(panel).findByRole('link', { name: /^Escrever email/ });
    expect(mail).toHaveFocus();
    expect(within(panel).getByText('Atendimento em horário comercial')).toBeVisible();
    expect(within(panel).getByText(SUPPORT_EMAIL)).toBeVisible();
    expect(decode(mail.getAttribute('href'))).toContain('Tela: Agenda e notificações');
    expect(decode(mail.getAttribute('href'))).toContain('Clínica: Clínica Alfa');

    // Copiar não fecha o painel: a pessoa precisa ver a confirmação.
    await user.click(within(panel).getByRole('button', { name: /^Copiar endereço de email/ }));
    expect(writeText).toHaveBeenCalledWith(SUPPORT_EMAIL);
    expect(await within(panel).findByRole('button', { name: /^Endereço copiado/ })).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('Endereço de email do suporte copiado.');

    await user.click(within(panel).getByRole('button', { name: /^Ver tutoriais/ }));
    expect(onOpenTutorials).toHaveBeenCalledOnce();
    expect(screen.queryByRole('group', { name: 'Suporte' })).not.toBeInTheDocument();
  });

  it('mostra "Deixe sua mensagem" só quando o formulário está disponível', async () => {
    const user = userEvent.setup();
    const onOpenMessageForm = vi.fn();
    render(<SupportMenu trigger="Falar com o suporte" getContext={() => ({ screen: 'Painel' })} onOpenMessageForm={onOpenMessageForm} />);
    await user.click(screen.getByRole('button', { name: 'Falar com o suporte' }));
    const panel = screen.getByRole('group', { name: 'Suporte' });
    await user.click(await within(panel).findByRole('button', { name: /^Deixe sua mensagem/ }));
    expect(onOpenMessageForm).toHaveBeenCalledOnce();
  });

  it('sem tutoriais (tela de login) mostra só email e cópia', async () => {
    const user = userEvent.setup();
    render(<SupportMenu trigger="Falar com o suporte" getContext={() => ({ screen: 'Login' })} />);
    await user.click(screen.getByRole('button', { name: 'Falar com o suporte' }));
    const panel = screen.getByRole('group', { name: 'Suporte' });
    const mail = await within(panel).findByRole('link', { name: /^Escrever email/ });
    expect(within(panel).queryByRole('button', { name: /^Ver tutoriais/ })).not.toBeInTheDocument();
    expect(within(panel).queryByRole('button', { name: /^Deixe sua mensagem/ })).not.toBeInTheDocument();
    expect(decode(mail.getAttribute('href'))).toContain('Tela: Login');
  });
});
