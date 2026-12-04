import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { mockSession } from '../../test/appTestData';
import * as services from '../../services/newsService';
import type { NoticiaSaude } from '../../services/newsService';
import { NewsPreferenceProvider } from './NewsPreferenceProvider';
import { NewsSettingsCard } from './NewsSettingsCard';
import { DashboardNews, clearNewsCache, relativeTime } from './DashboardNews';

vi.mock('../../services/newsService', () => ({ getNoticiasSaude: vi.fn() }));
const privacy = vi.hoisted(() => ({ preferences: true }));
vi.mock('../privacy/ConsentProvider', () => ({ useConsent: () => ({ consent: { preferences: privacy.preferences } }) }));

const now = Date.now();
const item = (titulo: string, categorias: NoticiaSaude['categorias'], hoursAgo: number, link = `https://agenciabrasil.ebc.com.br/saude/${titulo.length}`): NoticiaSaude =>
  ({ titulo, link, fonte: 'Agência Brasil', publicadoEm: new Date(now - hoursAgo * 3_600_000).toISOString(), resumo: `Resumo de ${titulo}`, categorias });
const mount = (ui: React.ReactNode) => render(<NewsPreferenceProvider session={mockSession()}>{ui}</NewsPreferenceProvider>);

beforeEach(() => { privacy.preferences = true; localStorage.clear(); vi.resetAllMocks(); clearNewsCache(); });
afterEach(() => cleanup());

describe('notícias de saúde no Painel', () => {
  it.each([[0.5, 'há 30 min'], [3, 'há 3 h'], [30, 'ontem'], [24 * 4, 'há 4 dias']])('%sh atrás → "%s"', (hours, label) =>
    expect(relativeTime(new Date(now - hours * 3_600_000).toISOString(), now)).toBe(label));

  it('lista as manchetes com link externo seguro e filtra por cirurgia e ANS', async () => {
    vi.mocked(services.getNoticiasSaude).mockResolvedValue([
      item('Hospital amplia cirurgias eletivas', ['cirurgia'], 2),
      item('ANS define reajuste dos planos', ['ans'], 5),
      item('Campanha de vacinação', [], 8),
      item('Link inseguro', [], 1, 'javascript:alert(1)'),
    ]);
    mount(<DashboardNews token="t" />);

    const link = await screen.findByRole('link', { name: /Hospital amplia cirurgias eletivas/ });
    expect(link).toHaveAttribute('href', expect.stringMatching(/^https:\/\/agenciabrasil/));
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.queryByText('Link inseguro')).not.toBeInTheDocument();
    expect(screen.getAllByRole('link')).toHaveLength(3);
    expect(screen.getByRole('button', { name: /Todas/ })).toHaveTextContent('3');

    fireEvent.click(screen.getByRole('button', { name: /Cirurgia e hospitais/ }));
    expect(screen.getAllByRole('link')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /ANS e planos/ }));
    expect(screen.getByRole('link', { name: /ANS define reajuste/ })).toBeVisible();
    expect(screen.getByText(/Fontes: Agência Brasil e Ministério da Saúde/)).toBeVisible();
  });

  it('filtro sem notícias mostra aviso e atalho para todas', async () => {
    vi.mocked(services.getNoticiasSaude).mockResolvedValue([item('Campanha de vacinação', [], 1)]);
    mount(<DashboardNews token="t" />);
    await screen.findByRole('link', { name: /Campanha/ });
    fireEvent.click(screen.getByRole('button', { name: /ANS e planos/ }));
    expect(screen.getByText(/Nenhuma notícia sobre ANS e planos de saúde/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Ver todas' }));
    expect(screen.getByRole('link', { name: /Campanha/ })).toBeVisible();
  });

  it('se a fonte falhar, a seção some sem erro', async () => {
    vi.mocked(services.getNoticiasSaude).mockRejectedValue(new Error('503'));
    const { container } = mount(<DashboardNews token="t" />);
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it('desligada em Opções, não aparece nem consulta a API', () => {
    mount(<><NewsSettingsCard /><DashboardNews token="t" /></>);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Exibir notícias de saúde no Painel inicial' }));
    expect(screen.queryByRole('region', { name: 'Notícias de saúde' })).not.toBeInTheDocument();
    expect(screen.queryByText('Notícias de saúde', { selector: 'h3' })).not.toBeInTheDocument();
  });
});
