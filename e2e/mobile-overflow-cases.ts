import { expect, test, type Page } from '@playwright/test';

type Dependencies = {
  setup: (page: Page) => Promise<unknown>;
  login: (page: Page, route?: string) => Promise<void>;
  session: { user: { id: number; clinicaId: number } };
};

const city = { codigo: 3170206, nome: 'Uberlândia', uf: 'MG' };

function forecastDay(offset: number) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const data = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return { data, diaSemana: null, resumo: 'Muitas nuvens com pancadas de chuva', tempMin: 20 + offset, tempMax: 30 + offset,
    umidadeMin: 40, umidadeMax: 90, periodos: [] };
}

const news = ['cirurgia', 'ans', 'cirurgia', 'ans', 'cirurgia'].map((categoria, index) => ({
  titulo: `Notícia de saúde ${index + 1}`, link: `https://agenciabrasil.ebc.com.br/saude/noticia-${index + 1}`,
  fonte: 'Agência Brasil', publicadoEm: new Date(Date.now() - (index + 1) * 3_600_000).toISOString(),
  resumo: 'Resumo da notícia.', categorias: [categoria],
}));

// Áreas que rolam na horizontal com a barra visível: no celular a barra cobria conteúdo (clima e notícias).
// Listas que rolam de propósito escondem a barra (scrollbar-width: none) e não contam.
export function visibleHorizontalScrollers(page: Page) {
  return page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('body *'))
    .filter(element => {
      const style = getComputedStyle(element);
      return ['auto', 'scroll'].includes(style.overflowX) && style.scrollbarWidth !== 'none'
        && element.scrollWidth > element.clientWidth + 1 && element.getClientRects().length > 0
        && !element.closest('table, .table-wrap, [role="table"]');
    })
    .map(element => `${element.tagName.toLowerCase()}.${[...element.classList].join('.')}`));
}

export function registerMobileOverflowCases({ setup, login, session }: Dependencies) {
  test('responsive #163: painel inicial sem rolagem horizontal visível e com "Hoje" antes do clima no celular', async ({ page }) => {
    await setup(page);
    const scope = `${session.user.clinicaId}:${session.user.id}`;
    await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
      key: 'hemodinks.weather', value: JSON.stringify({ version: 1, scopes: { [scope]: { enabled: true, city } } }),
    });
    await page.route('http://localhost:5000/api/clima/previsao/**', route => route.fulfill({
      json: { codigo: city.codigo, municipio: city.nome, uf: city.uf, fonte: 'INMET', dias: [0, 1, 2, 3].map(forecastDay) },
    }));
    await page.route('http://localhost:5000/api/clima/alertas/**', route => route.fulfill({ json: [] }));
    // Medição de agora: rodapé mais longo ("Agora: estação … do INMET …") também não pode criar rolagem horizontal.
    await page.route('http://localhost:5000/api/clima/condicao-atual/**', route => route.fulfill({
      json: { codigo: city.codigo, fonte: 'inmet', estacao: 'A507', local: 'Uberlandia', distanciaKm: 3.1,
        medidoEm: new Date(Date.now() - 20 * 60_000).toISOString(), temperatura: 31.6, umidade: 41 },
    }));
    await page.route('http://localhost:5000/api/noticias-saude', route => route.fulfill({ json: news }));
    await page.route('http://localhost:5000/api/noticias-saude/google**', route => route.fulfill({ json: news }));

    await login(page, '/dashboard');
    const weather = page.getByRole('complementary', { name: `Clima em ${city.nome}, ${city.uf}` });
    await expect(weather.getByRole('list', { name: 'Próximos dias' })).toBeVisible();
    await expect(weather).toContainText('agora');
    await expect(page.getByRole('heading', { name: /Notícias de saúde/ })).toBeVisible();

    expect(await visibleHorizontalScrollers(page)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);

    const isMobile = (page.viewportSize()?.width ?? 1440) <= 760;
    if (isMobile) {
      const today = page.getByRole('region', { name: /^Hoje/ });
      const [todayBox, weatherBox] = await Promise.all([today.boundingBox(), weather.boundingBox()]);
      expect(todayBox && weatherBox && todayBox.y < weatherBox.y).toBe(true);
    }
  });
}
