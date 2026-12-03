import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { mockSession } from '../../test/appTestData';
import * as services from '../../services/weatherService';
import { WeatherPreferenceProvider } from './WeatherPreferenceProvider';
import { WeatherSettingsCard } from './WeatherSettingsCard';
import { DashboardWeather, currentPeriod } from './DashboardWeather';
import { weatherKind } from './WeatherArt';

vi.mock('../../services/weatherService', () => ({ getClimaMunicipios: vi.fn(), getClimaPrevisao: vi.fn() }));
const privacy = vi.hoisted(() => ({ preferences: true }));
vi.mock('../privacy/ConsentProvider', () => ({ useConsent: () => ({ consent: { preferences: privacy.preferences } }) }));

const STORAGE_KEY = 'hemodinks.weather';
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

beforeEach(() => { privacy.preferences = true; localStorage.clear(); vi.resetAllMocks(); });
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
    expect(card).toHaveTextContent('Fonte: INMET');
    expect(card.querySelector('svg.weather-art.is-cloudy')).not.toBeNull();
    expect(services.getClimaPrevisao).toHaveBeenCalledWith('t', 3170206);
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
    expect(screen.getByText('Uberlândia, MG')).toBeVisible();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).scopes).toMatchObject({
      [`${mockSession().user.clinicaId ?? 'none'}:${mockSession().user.id}`]: { enabled: true, city: { codigo: 3170206, nome: 'Uberlândia', uf: 'MG' } },
    });
    fireEvent.click(toggle);
    expect(screen.queryByLabelText('Cidade')).not.toBeInTheDocument();
  });

  it('sem consentimento de preferências, não grava no navegador', () => {
    privacy.preferences = false;
    mount(<WeatherSettingsCard token="t" />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Exibir clima e tempo no Painel inicial' }));
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
