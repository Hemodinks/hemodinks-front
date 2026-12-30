import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { mockSession } from '../../test/appTestData';
import * as services from '../../services/weatherService';
import { WeatherPreferenceProvider } from './WeatherPreferenceProvider';
import { WeatherSettingsCard, groupByInitial } from './WeatherSettingsCard';
import { DashboardWeather, clearWeatherCache, currentPeriod } from './DashboardWeather';
import { weatherKind } from './WeatherArt';
import { alertShortWindow, alertTiming, formatDuration, headlineAlert } from './weatherAlerts';
import type { AlertaClima } from '../../services/weatherService';

vi.mock('../../services/weatherService', () => ({
  getClimaMunicipios: vi.fn(), getClimaPrevisao: vi.fn(), getClimaAlertas: vi.fn(), getClimaCondicaoAtual: vi.fn(),
}));
const privacy = vi.hoisted(() => ({ preferences: true }));
vi.mock('../privacy/ConsentProvider', () => ({ useConsent: () => ({ consent: { preferences: privacy.preferences } }) }));

const STORAGE_KEY = 'hemodinks.weather';
// eslint-disable-next-line no-restricted-syntax -- dia local dos dois lados (teste e componente no mesmo fuso)
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const forecast = () => ({
  codigo: 3170206, municipio: 'Uberlândia', uf: 'MG', fonte: 'INMET',
  dias: [
    { data: todayKey(), diaSemana: 'Quinta-Feira', resumo: 'Muitas nuvens', tempMin: 19, tempMax: 32, umidadeMin: 50, umidadeMax: 100,
      periodos: (['manha', 'tarde', 'noite'] as const).map(periodo => ({ periodo, resumo: 'Muitas nuvens', tempMin: 20, tempMax: 31,
        umidadeMin: 55, umidadeMax: 95, ventoDirecao: 'S', ventoIntensidade: 'Fracos' })) },
    { data: '2099-01-02', diaSemana: 'Sexta-Feira', resumo: 'Chuva', tempMin: 20, tempMax: 29, umidadeMin: 60, umidadeMax: 100, periodos: [] },
  ],
});
const storeCity = (enabled = true) => localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1,
  scopes: { [`${mockSession().user.clinicaId ?? 'none'}:${mockSession().user.id}`]: { enabled, city: { codigo: 3170206, nome: 'Uberlândia', uf: 'MG' } } } }));
const mount = (ui: React.ReactNode) => render(<WeatherPreferenceProvider session={mockSession()}>{ui}</WeatherPreferenceProvider>);

beforeEach(() => { privacy.preferences = true; localStorage.clear(); vi.resetAllMocks(); clearWeatherCache(); });
afterEach(() => cleanup());

describe('clima no Painel inicial', () => {
  it.each([
    ['Muitas nuvens com pancadas de chuva e trovoadas isoladas', 'storm'], ['Chuva fraca', 'rain'], ['Sol com pancadas de chuva', 'sunrain'],
    ['Nublado', 'cloudy'], ['Poucas nuvens', 'partly'], ['Céu claro', 'clear'], ['Nevoeiro', 'fog'],
  ])('classifica "%s" como %s', (resumo, kind) => expect(weatherKind(resumo)).toBe(kind));

  it.each([[4, 'noite'], [5, 'manha'], [11, 'manha'], [12, 'tarde'], [17, 'tarde'], [18, 'noite']])('às %ih o período é %s',
    (hour, period) => expect(currentPeriod(new Date(2026, 11, 3, hour))).toBe(period));

  it('sem cidade, convida a escolher a cidade em Opções', () => {
    const onOpenSettings = vi.fn();
    mount(<DashboardWeather token="t" onOpenSettings={onOpenSettings} />);
    fireEvent.click(screen.getByRole('button', { name: /Escolher cidade/ }));
    expect(onOpenSettings).toHaveBeenCalled();
    expect(services.getClimaPrevisao).not.toHaveBeenCalled();
  });

  it('mostra a previsão do INMET da cidade escolhida', async () => {
    storeCity();
    vi.mocked(services.getClimaPrevisao).mockResolvedValue(forecast());
    mount(<DashboardWeather token="t" />);
    const card = await screen.findByRole('complementary', { name: 'Clima em Uberlândia, MG' });
    await waitFor(() => expect(card).toHaveTextContent('31°'));
    expect(card).toHaveTextContent('Muitas nuvens');
    expect(card).toHaveTextContent('mín 20°');
    expect(card).toHaveTextContent('55% a 95%');
    expect(card).toHaveTextContent('Amanhã');
    expect(card).toHaveTextContent('Previsão: INMET');
    expect(card).not.toHaveTextContent('agora');
    expect(card.querySelector('svg.weather-art.is-cloudy')).not.toBeNull();
    expect(services.getClimaPrevisao).toHaveBeenCalledWith('t', 3170206);
  });

  it('com medição recente, destaca a temperatura de agora e deixa a previsão embaixo', async () => {
    storeCity();
    vi.mocked(services.getClimaPrevisao).mockResolvedValue(forecast());
    const medidoEm = new Date(Date.now() - 30 * 60_000).toISOString();
    vi.mocked(services.getClimaCondicaoAtual).mockResolvedValue({ codigo: 3170206, fonte: 'aeroporto', estacao: 'SBUL', local: 'Uberlandia',
      distanciaKm: 8.2, medidoEm, temperatura: 32.4, umidade: 41 });
    mount(<DashboardWeather token="t" />);
    const card = await screen.findByRole('complementary', { name: 'Clima em Uberlândia, MG' });
    await waitFor(() => expect(card).toHaveTextContent('32°agora'));
    expect(card).toHaveTextContent('máx 31° · mín 20° previstas');
    expect(card).toHaveTextContent('Agora: aeroporto de Uberlandia (SBUL), medido às');
    expect(card).toHaveTextContent('Previsão: INMET');
    expect(services.getClimaCondicaoAtual).toHaveBeenCalledWith('t', 3170206);
  });

  it.each([
    ['medição com mais de 2 horas', () => Promise.resolve({ codigo: 3170206, fonte: 'inmet' as const, estacao: 'A507', local: 'Uberlandia',
      distanciaKm: 3, medidoEm: new Date(Date.now() - 3 * 60 * 60_000).toISOString(), temperatura: 25, umidade: null })],
    ['sem medição (404)', () => Promise.reject(new Error('Sem medição recente perto deste município.'))],
  ])('com %s, mostra só a previsão', async (_caso, resposta) => {
    storeCity();
    vi.mocked(services.getClimaPrevisao).mockResolvedValue(forecast());
    vi.mocked(services.getClimaCondicaoAtual).mockImplementation(resposta);
    mount(<DashboardWeather token="t" />);
    const card = await screen.findByRole('complementary', { name: 'Clima em Uberlândia, MG' });
    await waitFor(() => expect(card).toHaveTextContent('31°máx'));
    await waitFor(() => expect(services.getClimaCondicaoAtual).toHaveBeenCalled());
    expect(card).not.toHaveTextContent('agora');
    expect(card).not.toHaveTextContent('25°');
  });

  it('desligado em Opções, não aparece nem consulta a API', () => {
    storeCity(false);
    const { container } = mount(<DashboardWeather token="t" />);
    expect(container).toBeEmptyDOMElement();
    expect(services.getClimaPrevisao).not.toHaveBeenCalled();
  });

  it('em Opções liga/desliga e escolhe estado e cidade', async () => {
    vi.mocked(services.getClimaMunicipios).mockResolvedValue([{ codigo: 3170107, nome: 'Uberaba' }, { codigo: 3170206, nome: 'Uberlândia' }]);
    mount(<WeatherSettingsCard token="t" />);
    const toggle = screen.getByRole('checkbox', { name: 'Exibir clima e tempo no Painel inicial' });
    expect(toggle).toBeChecked();
    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'MG' } });
    await waitFor(() => expect(screen.getByLabelText('Cidade')).toBeEnabled());
    fireEvent.change(screen.getByLabelText('Cidade'), { target: { value: '3170206' } });
    expect(screen.getByText(/Previsão de/)).toHaveTextContent('Uberlândia, MG');
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).scopes).toMatchObject({
      [`${mockSession().user.clinicaId ?? 'none'}:${mockSession().user.id}`]: { enabled: true, city: { codigo: 3170206, nome: 'Uberlândia', uf: 'MG' } },
    });
    fireEvent.click(toggle);
    expect(screen.queryByLabelText('Cidade')).not.toBeInTheDocument();
  });

  it('ao escolher o estado, sugere a capital e agrupa as cidades pela letra inicial', async () => {
    vi.mocked(services.getClimaMunicipios).mockResolvedValue([
      { codigo: 3100104, nome: 'Abadia dos Dourados' }, { codigo: 3100203, nome: 'Abaeté' }, { codigo: 3106200, nome: 'Belo Horizonte' },
      { codigo: 3170206, nome: 'Uberlândia' }, { codigo: 3171303, nome: 'Úrsula' },
    ]);
    mount(<WeatherSettingsCard token="t" />);
    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'MG' } });
    const city = screen.getByLabelText('Cidade') as HTMLSelectElement;
    await waitFor(() => expect(city.value).toBe('3106200'));
    expect(screen.getByText(/Previsão de/)).toHaveTextContent('Belo Horizonte, MG');
    expect(screen.getByRole('option', { name: 'Belo Horizonte (capital)' })).toBeInTheDocument();
    expect([...city.querySelectorAll('optgroup')].map(group => group.label)).toEqual(['A', 'B', 'U']);
    expect([...city.querySelectorAll('optgroup[label="U"] option')].map(option => option.textContent)).toEqual(['Uberlândia', 'Úrsula']);

    fireEvent.change(city, { target: { value: '3170206' } });
    expect(screen.getByText(/Previsão de/)).toHaveTextContent('Uberlândia, MG');
  });

  it('agrupa por letra ignorando acentos', () => {
    expect(groupByInitial([{ codigo: 1, nome: 'Água Boa' }, { codigo: 2, nome: 'Araxá' }, { codigo: 3, nome: 'Érico' }]).map(([letter, items]) => [letter, items.length]))
      .toEqual([['A', 2], ['E', 1]]);
  });

  it('sem consentimento de preferências, não grava no navegador', () => {
    privacy.preferences = false;
    mount(<WeatherSettingsCard token="t" />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Exibir clima e tempo no Painel inicial' }));
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('formata duração e escolhe o aviso mais grave em vigor', () => {
    const now = new Date(2026, 11, 3, 14, 0);
    const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).toISOString();
    const alert = (id: string, nivel: 1 | 2 | 3, inicio: string, fim: string): AlertaClima => ({ id, descricao: 'Tempestade', severidade: 'Perigo',
      nivel, cor: '#FFFE00', inicio, fim, riscos: [], instrucoes: [] });
    const ativoLeve = alert('a', 1, at(3, 9, 13), at(3, 23, 59));
    const ativoGrave = alert('b', 2, at(3, 10), at(4, 9));
    const futuro = alert('c', 3, at(4, 0), at(4, 23, 59));
    expect(formatDuration(45 * 60_000)).toBe('45min');
    expect(formatDuration((9 * 60 + 59) * 60_000)).toBe('9h 59min');
    expect(formatDuration(48 * 3_600_000)).toBe('2 dias');
    expect(headlineAlert([ativoLeve, ativoGrave], now)?.id).toBe('b');
    // Mais grave começando nas próximas 24 h passa à frente do que está em vigor.
    expect(headlineAlert([ativoLeve, futuro, ativoGrave], now)?.id).toBe('c');
    expect(headlineAlert([futuro], now)?.id).toBe('c');
    // Só se for mais grave e começar em até 24 h.
    const futuroIgual = alert('d', 2, at(4, 0), at(4, 23, 59));
    const futuroDistante = alert('e', 3, at(5, 0), at(5, 23, 59));
    expect(headlineAlert([ativoGrave, futuroIgual, futuroDistante], now)?.id).toBe('b');
    expect(alertShortWindow(ativoLeve, now)).toBe('até 23h59');
    expect(alertShortWindow(ativoGrave, now)).toBe('até amanhã 09h00');
    expect(alertTiming(ativoLeve, now)).toBe('termina em 9h 59min');
    expect(alertTiming(futuro, now)).toBe('começa em 10h · dura 23h 59min');
  });

  it('mostra o alerta no cartão e a previsão completa com avisos, períodos e próximos dias', async () => {
    storeCity();
    const now = Date.now();
    vi.mocked(services.getClimaPrevisao).mockResolvedValue(forecast());
    vi.mocked(services.getClimaAlertas).mockResolvedValue([{ id: '1', descricao: 'Tempestade', severidade: 'Perigo Potencial', nivel: 1, cor: '#FFFE00',
      inicio: new Date(now - 3_600_000).toISOString(), fim: new Date(now + 2 * 3_600_000).toISOString(),
      riscos: ['Chuva entre 20 e 30 mm/h.'], instrucoes: ['Defesa Civil (199).'] }]);
    mount(<DashboardWeather token="t" />);

    const strip = await screen.findByRole('button', { name: /Alerta: Tempestade/ });
    expect(strip).toHaveTextContent('Perigo Potencial');
    // A máxima é do período previsto, não a temperatura de agora.
    expect(screen.getByRole('complementary', { name: 'Clima em Uberlândia, MG' })).toHaveTextContent(/Previsão para esta (manhã|tarde|noite)/);
    expect(services.getClimaAlertas).toHaveBeenCalledWith('t', 3170206);

    fireEvent.click(screen.getByRole('button', { name: /Ver previsão completa/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Previsão do tempo' });
    expect(dialog).toHaveTextContent('Em vigor');
    expect(dialog).toHaveTextContent(/termina em (1h 5\dmin|2h)/);
    expect(dialog).toHaveTextContent('Chuva entre 20 e 30 mm/h.');
    expect(dialog).toHaveTextContent('Manhã');
    expect(dialog).toHaveTextContent('Noite');
    expect(dialog).toHaveTextContent('Próximos dias');
    expect(dialog).toHaveTextContent('Fonte: INMET');
  });

  it('sem avisos, informa que não há alertas', async () => {
    storeCity();
    vi.mocked(services.getClimaPrevisao).mockResolvedValue(forecast());
    vi.mocked(services.getClimaAlertas).mockResolvedValue([]);
    mount(<DashboardWeather token="t" />);
    fireEvent.click(await screen.findByRole('button', { name: /Ver previsão completa/ }));
    expect(await screen.findByText(/Nenhum aviso do INMET/)).toBeVisible();
    expect(screen.queryByRole('button', { name: /Alerta:/ })).not.toBeInTheDocument();
  });
});

describe('falha isolada do cartão de clima', () => {
  it('se o cartão quebrar, some sem derrubar o restante da tela', async () => {
    const { WeatherErrorBoundary } = await import('./WeatherErrorBoundary');
    const Broken = () => { throw new Error('falhou'); };
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<div><p>Painel continua</p><WeatherErrorBoundary><Broken /></WeatherErrorBoundary></div>);
    expect(screen.getByText('Painel continua')).toBeVisible();
    spy.mockRestore();
  });
});
