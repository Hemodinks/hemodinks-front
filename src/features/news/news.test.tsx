import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { mockSession } from '../../test/appTestData';
import * as services from '../../services/newsService';
import type { NoticiaSaude } from '../../services/newsService';
import { NewsPreferenceProvider } from './NewsPreferenceProvider';
import { NewsSettingsCard } from './NewsSettingsCard';
import { DashboardNews, clearNewsCache, relativeTime } from './DashboardNews';

vi.mock('../../services/newsService', () => ({ getNoticiasSaude: vi.fn(), getNoticiasGoogle: vi.fn() }));
const privacy = vi.hoisted(() => ({ preferences: true }));
vi.mock('../privacy/ConsentProvider', () => ({ useConsent: () => ({ consent: { preferences: privacy.preferences } }) }));
const weather = vi.hoisted(() => ({ city: { codigo: 2611606, nome: 'Recife', uf: 'PE' } as { codigo: number; nome: string; uf: string } | null }));
vi.mock('../weather/WeatherPreferenceProvider', () => ({ useWeatherPreference: () => ({ city: weather.city }) }));

const now = Date.now();
const item = (titulo: string, categorias: NoticiaSaude['categorias'], hoursAgo: number, link = `https://agenciabrasil.ebc.com.br/saude/${titulo.length}`, fonte = 'Agência Brasil'): NoticiaSaude =>
  ({ titulo, link, fonte, publicadoEm: new Date(now - hoursAgo * 3_600_000).toISOString(), resumo: `Resumo de ${titulo}`, categorias });
const local = (titulo: string, categorias: NoticiaSaude['categorias'], hoursAgo: number) =>
  ({ ...item(titulo, categorias, hoursAgo, `https://news.google.com/rss/articles/${encodeURIComponent(titulo)}`, 'Jornal do Commercio'), resumo: null });
const mount = (ui: React.ReactNode) => render(<NewsPreferenceProvider session={mockSession()}>{ui}</NewsPreferenceProvider>);
const chooseSource = (label: string) =>
  fireEvent.change(screen.getByRole('combobox', { name: 'Fonte' }), { target: { value: { 'Agência Brasil': 'agencia', 'Ministério da Saúde': 'ministerio', 'Todas as fontes': 'todas' }[label] } });

beforeEach(() => {
  privacy.preferences = true; weather.city = { codigo: 2611606, nome: 'Recife', uf: 'PE' };
  localStorage.clear(); vi.resetAllMocks(); clearNewsCache();
});
afterEach(() => cleanup());

describe('notícias de saúde no Painel', () => {
  it.each([[0.5, 'há 30 min'], [3, 'há 3 h'], [30, 'ontem'], [24 * 4, 'há 4 dias']])('%sh atrás → "%s"', (hours, label) =>
    expect(relativeTime(new Date(now - hours * 3_600_000).toISOString(), now)).toBe(label));

  it('por padrão mostra notícias locais do Google pela cidade do Clima, com link seguro e filtro por tema', async () => {
    vi.mocked(services.getNoticiasGoogle).mockResolvedValue([
      local('Hospital de Recife amplia cirurgias', ['cirurgia'], 2),
      local('Operadora e ANS discutem reajuste', ['ans'], 5),
      local('Vacinação nos postos', [], 8),
      { ...local('Link inseguro', [], 1), link: 'javascript:alert(1)' },
    ]);
    mount(<DashboardNews token="t" />);

    const link = await screen.findByRole('link', { name: /Hospital de Recife amplia cirurgias/ });
    expect(services.getNoticiasGoogle).toHaveBeenCalledWith('t', { cidade: 'Recife', uf: 'PE', termo: null });
    expect(services.getNoticiasSaude).not.toHaveBeenCalled();
    expect(screen.getByRole('combobox', { name: 'Fonte' })).toHaveDisplayValue('Locais: Recife/PE');
    expect(link).toHaveAttribute('href', expect.stringMatching(/^https:\/\/news\.google\.com\//));
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link).toHaveTextContent('Jornal do Commercio');
    expect(screen.queryByText('Link inseguro')).not.toBeInTheDocument();
    expect(screen.getAllByRole('link')).toHaveLength(3);
    expect(screen.getByRole('button', { name: /^Todas/ })).toHaveTextContent('3');

    fireEvent.click(screen.getByRole('button', { name: /Cirurgia e hospitais/ }));
    expect(screen.getAllByRole('link')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /ANS e planos/ }));
    expect(screen.getByRole('link', { name: /Operadora e ANS/ })).toBeVisible();
    expect(screen.getByText(/Fonte: Google Notícias/)).toBeVisible();
  });

  it('troca de fonte: Agência Brasil, Ministério e todas juntas', async () => {
    vi.mocked(services.getNoticiasGoogle).mockResolvedValue([local('Notícia local', [], 3)]);
    vi.mocked(services.getNoticiasSaude).mockResolvedValue([
      item('Hospital amplia cirurgias eletivas', ['cirurgia'], 2),
      item('Ministério amplia vacinação', [], 1, 'https://www.gov.br/saude/a', 'Ministério da Saúde'),
    ]);
    mount(<DashboardNews token="t" />);
    await screen.findByRole('link', { name: /Notícia local/ });

    chooseSource('Agência Brasil');
    expect(await screen.findByRole('link', { name: /Hospital amplia cirurgias/ })).toBeVisible();
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByText(/Fonte: Agência Brasil\./)).toBeVisible();

    chooseSource('Ministério da Saúde');
    expect(screen.getAllByRole('link').map(link => link.textContent)).toEqual([expect.stringContaining('Ministério amplia vacinação')]);

    chooseSource('Todas as fontes');
    const titles = screen.getAllByRole('link').map(link => link.querySelector('strong')?.textContent);
    expect(titles).toEqual(['Ministério amplia vacinação', 'Hospital amplia cirurgias eletivas', 'Notícia local']);
    expect(services.getNoticiasSaude).toHaveBeenCalledTimes(1);
  });

  it('busca por termo vai ao Google na cidade; termo com operador é recusado sem consultar', async () => {
    vi.mocked(services.getNoticiasGoogle).mockResolvedValue([local('Vacinação nos postos', [], 8)]);
    mount(<DashboardNews token="t" />);
    await screen.findByRole('link', { name: /Vacinação/ });
    const input = screen.getByRole('searchbox', { name: 'Buscar notícias por palavra ou tema' });

    fireEvent.change(input, { target: { value: 'site:exemplo.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Use de 2 a 80 letras ou números');
    expect(services.getNoticiasGoogle).toHaveBeenCalledTimes(1);

    vi.mocked(services.getNoticiasGoogle).mockResolvedValue([]);
    fireEvent.change(input, { target: { value: '  dengue  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(await screen.findByText(/Nenhuma notícia encontrada para "dengue"/)).toBeVisible();
    expect(services.getNoticiasGoogle).toHaveBeenLastCalledWith('t', { cidade: 'Recife', uf: 'PE', termo: 'dengue' });

    fireEvent.click(screen.getAllByRole('button', { name: 'Limpar busca' })[0]);
    expect(await screen.findByRole('link', { name: /Vacinação/ })).toBeVisible();
    expect(input).toHaveValue('');
  });

  it('na fonte pública a busca filtra a lista sem ir ao Google', async () => {
    vi.mocked(services.getNoticiasGoogle).mockResolvedValue([]);
    vi.mocked(services.getNoticiasSaude).mockResolvedValue([item('Casos de dengue caem', [], 2, 'https://agenciabrasil.ebc.com.br/saude/d'), item('Mutirão de cirurgias', ['cirurgia'], 3)]);
    mount(<DashboardNews token="t" />);
    chooseSource('Agência Brasil');
    await screen.findByRole('link', { name: /Mutirão/ });
    expect(screen.getByText('A busca filtra as notícias desta fonte.')).toBeVisible();

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'DENGUE' } });
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByRole('link', { name: /Casos de dengue/ })).toBeVisible();
    expect(services.getNoticiasGoogle).toHaveBeenCalledTimes(1);
  });

  it('sem cidade no Clima, busca saúde no Brasil e orienta a escolher a cidade', async () => {
    weather.city = null;
    vi.mocked(services.getNoticiasGoogle).mockResolvedValue([local('Notícia nacional', [], 1)]);
    mount(<DashboardNews token="t" />);
    await screen.findByRole('link', { name: /Notícia nacional/ });
    expect(services.getNoticiasGoogle).toHaveBeenCalledWith('t', { cidade: null, uf: null, termo: null });
    expect(screen.getByRole('combobox', { name: 'Fonte' })).toHaveDisplayValue('Google Notícias (Brasil)');
    expect(screen.getByText(/Escolha a cidade do Clima em Opções/)).toBeVisible();
  });

  it('filtro sem notícias mostra aviso e atalho para todas', async () => {
    vi.mocked(services.getNoticiasGoogle).mockResolvedValue([local('Campanha de vacinação', [], 1)]);
    mount(<DashboardNews token="t" />);
    await screen.findByRole('link', { name: /Campanha/ });
    fireEvent.click(screen.getByRole('button', { name: /ANS e planos/ }));
    expect(screen.getByText(/Nenhuma notícia sobre ANS e planos de saúde/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Ver todas' }));
    expect(screen.getByRole('link', { name: /Campanha/ })).toBeVisible();
  });

  it('se a fonte falhar, avisa e deixa trocar de fonte', async () => {
    vi.mocked(services.getNoticiasGoogle).mockRejectedValue(new Error('503'));
    vi.mocked(services.getNoticiasSaude).mockResolvedValue([item('Hospital amplia cirurgias eletivas', ['cirurgia'], 2)]);
    mount(<DashboardNews token="t" />);
    expect(await screen.findByText(/Não foi possível carregar as notícias desta fonte/)).toBeVisible();
    chooseSource('Agência Brasil');
    expect(await screen.findByRole('link', { name: /Hospital amplia/ })).toBeVisible();
  });

  it('desligada em Opções, não aparece nem consulta a API', () => {
    mount(<><NewsSettingsCard /><DashboardNews token="t" /></>);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Exibir notícias de saúde no Painel inicial' }));
    expect(screen.queryByRole('region', { name: 'Notícias de saúde' })).not.toBeInTheDocument();
    expect(screen.queryByText('Notícias de saúde', { selector: 'h3' })).not.toBeInTheDocument();
  });
});
