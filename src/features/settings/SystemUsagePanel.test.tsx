import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { PlatformUsageSummary } from '../../services';
import type { AuthSession } from '../../types';
import { SystemUsagePanel } from './SystemUsagePanel';

vi.mock('../../services', () => ({ getPlatformUsage: vi.fn() }));
vi.mock('../usage/usageTracker', () => ({ flushUsage: vi.fn(async () => undefined) }));
vi.mock('./systemUsageExport', () => ({ exportSystemUsage: vi.fn(async () => undefined) }));
import { getPlatformUsage } from '../../services';
import { flushUsage } from '../usage/usageTracker';
import { exportSystemUsage } from './systemUsageExport';

const superAdmin = { token: 'token', user: { id: 1, nome: 'Super', email: 's@x.test', perfilId: 5 } } as AuthSession;
const admin = { token: 'token', user: { id: 2, nome: 'Admin', email: 'a@x.test', perfilId: 1 } } as AuthSession;

const summary: PlatformUsageSummary = {
  inicio: '2026-12-15', fim: '2026-12-17', inicioAnterior: '2026-12-12', fimAnterior: '2026-12-14', clinicaId: null, hoje: '2026-12-17',
  retencaoMeses: 13, primeiroRegistro: '2026-10-01', total: 9, totalAnterior: 6,
  porDia: [{ dia: '2026-12-16', total: 3 }, { dia: '2026-12-17', total: 6 }],
  clinicas: [{ id: 1, nome: 'Clínica Padrão' }, { id: 2, nome: 'Clínica Beta' }],
  itens: [
    { chave: 'tela:pacientes', tipo: 'tela', nome: 'Pacientes', total: 8, totalAnterior: 4, ultimoUso: '2026-12-17', diasSemUso: 0, porDia: [],
      porClinica: [{ clinicaId: 2, total: 3 }, { clinicaId: 1, total: 5 }] },
    { chave: 'acao:calculadora', tipo: 'acao', nome: 'Abrir a calculadora', total: 1, totalAnterior: 0, ultimoUso: '2026-11-01', diasSemUso: 46, porDia: [],
      porClinica: [{ clinicaId: 2, total: 1 }] },
    { chave: 'tela:agenda', tipo: 'tela', nome: 'Agenda e notificações', total: 0, totalAnterior: 2, ultimoUso: null, diasSemUso: null, porDia: [], porClinica: [] },
  ],
};

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>;
}

beforeEach(() => { vi.mocked(getPlatformUsage).mockReset(); vi.mocked(exportSystemUsage).mockClear(); });

it('não consulta nem mostra nada para quem não é SuperAdmin', () => {
  const { container } = render(<SystemUsagePanel session={admin} />, { wrapper });
  expect(container).toBeEmptyDOMElement();
  expect(getPlatformUsage).not.toHaveBeenCalled();
});

it('mostra o resumo, o ranking e filtra por clínica, tipo e itens parados', async () => {
  const user = userEvent.setup();
  vi.mocked(getPlatformUsage).mockResolvedValue(summary);
  render(<SystemUsagePanel session={superAdmin} />, { wrapper });

  const kpis = await screen.findByRole('list', { name: 'Resumo do período' });
  expect(kpis).toHaveTextContent('Acessos no período9');
  expect(kpis).toHaveTextContent('Telas usadas1 de 2');
  expect(within(kpis).getByRole('button', { name: /Sem uso há 30 dias ou mais/ })).toHaveTextContent('2');
  const table = screen.getByRole('table', { name: 'Uso por tela e funcionalidade' });
  const rows = within(table).getAllByRole('row').slice(1);
  expect(rows[0]).toHaveTextContent('Pacientes');
  expect(rows[0]).toHaveTextContent('Hoje');
  expect(rows[2]).toHaveTextContent('Sem registro');
  expect(screen.getByRole('button', { name: '17/12/2026: 6 acesso(s)' })).toBeInTheDocument();

  await user.click(screen.getByRole('checkbox', { name: /Só sem uso há 30 dias/ }));
  expect(within(table).queryByText('Pacientes')).not.toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('Tipo'), 'acao');
  expect(within(table).getAllByRole('row')).toHaveLength(2);
  expect(within(table).getByText('Abrir a calculadora')).toBeInTheDocument();

  await user.selectOptions(screen.getByLabelText('Clínica'), '2');
  await waitFor(() => expect(getPlatformUsage).toHaveBeenLastCalledWith(expect.objectContaining({ clinicaId: 2 }), 'token'));
  await user.click(screen.getByRole('button', { name: '12 meses' }));
  await waitFor(() => expect(vi.mocked(getPlatformUsage).mock.calls.length).toBeGreaterThanOrEqual(3));
});

it('ordena pelos cabeçalhos, busca por nome, mostra a participação e filtra pelo indicador de itens parados', async () => {
  const user = userEvent.setup();
  vi.mocked(getPlatformUsage).mockResolvedValue(summary);
  render(<SystemUsagePanel session={superAdmin} />, { wrapper });
  const table = await screen.findByRole('table', { name: 'Uso por tela e funcionalidade' });
  const names = () => within(table).getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell')[0].textContent);

  expect(names()).toEqual(['Pacientes', 'Abrir a calculadora', 'Agenda e notificações']);
  expect(within(table).getAllByRole('row')[1]).toHaveTextContent('89%');
  // Padrão: uso mais recente primeiro.
  expect(within(table).getByRole('columnheader', { name: /Último uso/ })).toHaveAttribute('aria-sort', 'descending');
  expect(screen.getByLabelText('Ordenar por')).toHaveValue('ultimoUso:desc');

  await user.click(within(table).getByRole('button', { name: /Tela ou funcionalidade/ }));
  expect(names()).toEqual(['Abrir a calculadora', 'Agenda e notificações', 'Pacientes']);
  await user.click(within(table).getByRole('button', { name: /Tela ou funcionalidade/ }));
  expect(names()).toEqual(['Pacientes', 'Agenda e notificações', 'Abrir a calculadora']);
  // Último uso: primeiro clique mais recente; o segundo inverte. "Sem registro" sempre no fim.
  await user.click(within(table).getByRole('button', { name: /Último uso/ }));
  expect(names()).toEqual(['Pacientes', 'Abrir a calculadora', 'Agenda e notificações']);
  await user.click(within(table).getByRole('button', { name: /Último uso/ }));
  expect(names()).toEqual(['Abrir a calculadora', 'Pacientes', 'Agenda e notificações']);
  await user.click(within(table).getByRole('button', { name: /Acessos no período/ }));
  expect(names()).toEqual(['Pacientes', 'Abrir a calculadora', 'Agenda e notificações']);

  await user.type(screen.getByRole('searchbox', { name: 'Buscar tela ou funcionalidade' }), 'calcula');
  expect(names()).toEqual(['Abrir a calculadora']);
  expect(screen.getByText('1 de 3 itens')).toBeInTheDocument();
  await user.clear(screen.getByRole('searchbox', { name: 'Buscar tela ou funcionalidade' }));

  await user.click(screen.getByRole('button', { name: /Sem uso há 30 dias ou mais/ }));
  expect(screen.getByRole('checkbox', { name: /Só sem uso há 30 dias/ })).toBeChecked();
  expect(within(table).queryByText('Pacientes')).not.toBeInTheDocument();
});

it('envia os acessos pendentes antes de consultar, ao abrir e ao atualizar', async () => {
  const user = userEvent.setup();
  const order: string[] = [];
  vi.mocked(flushUsage).mockImplementation(async () => { order.push('flush'); });
  vi.mocked(getPlatformUsage).mockImplementation(async () => { order.push('consulta'); return summary; });
  render(<SystemUsagePanel session={superAdmin} />, { wrapper });
  await screen.findByRole('list', { name: 'Resumo do período' });
  expect(order).toEqual(['flush', 'consulta']);

  await user.click(screen.getByRole('button', { name: 'Atualizar uso do sistema' }));
  await waitFor(() => expect(order).toEqual(['flush', 'consulta', 'flush', 'consulta']));
});

it('avisa quando a consulta falha', async () => {
  vi.mocked(getPlatformUsage).mockRejectedValue(new Error('falha'));
  render(<SystemUsagePanel session={superAdmin} />, { wrapper });
  expect(await screen.findByText('Não foi possível carregar o uso do sistema.')).toBeInTheDocument();
});

it('compara com o período anterior e detalha o uso por clínica', async () => {
  const user = userEvent.setup();
  vi.mocked(getPlatformUsage).mockResolvedValue(summary);
  render(<SystemUsagePanel session={superAdmin} />, { wrapper });
  const kpis = await screen.findByRole('list', { name: 'Resumo do período' });
  expect(kpis).toHaveTextContent(/\+50% \(6 no período anterior\) contra 12\/12\/2026 a 14\/12\/2026/);
  expect(screen.queryByText(/Pouco tempo de dados/)).not.toBeInTheDocument();

  const table = screen.getByRole('table', { name: 'Uso por tela e funcionalidade' });
  const rows = within(table).getAllByRole('row').slice(1);
  expect(within(rows[0]).getByText('+100%')).toBeInTheDocument();
  expect(within(rows[1]).getByText('Novo')).toBeInTheDocument();
  expect(within(rows[2]).getByText('−100%')).toBeInTheDocument();
  expect(rows[2]).toHaveTextContent('Nenhuma');

  await user.click(within(rows[0]).getByText('2 clínicas'));
  const clinics = within(rows[0]).getByRole('list', { name: 'Uso de Pacientes por clínica' });
  expect(within(clinics).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Clínica Padrão5', 'Clínica Beta3']);

  await user.click(within(table).getByRole('button', { name: /Variação/ }));
  expect(within(table).getAllByRole('row')[1]).toHaveTextContent('Pacientes');
});

it('esconde a coluna de clínicas com uma clínica escolhida e avisa sem período anterior', async () => {
  vi.mocked(getPlatformUsage).mockResolvedValue({ ...summary, clinicaId: 2, inicioAnterior: null, fimAnterior: null });
  render(<SystemUsagePanel session={superAdmin} />, { wrapper });
  const kpis = await screen.findByRole('list', { name: 'Resumo do período' });
  expect(kpis).toHaveTextContent('Sem dados do período anterior para comparar');
  const table = screen.getByRole('table', { name: 'Uso por tela e funcionalidade' });
  expect(within(table).queryByRole('columnheader', { name: 'Clínicas' })).not.toBeInTheDocument();
  expect(within(table).getAllByText('Sem dados')).toHaveLength(3);
});

it('avisa quando há pouco tempo de dados ou nada contado', async () => {
  vi.mocked(getPlatformUsage).mockResolvedValueOnce({ ...summary, primeiroRegistro: '2026-12-10' });
  const { unmount } = render(<SystemUsagePanel session={superAdmin} />, { wrapper });
  expect(await screen.findByText(/Pouco tempo de dados: só 8 dia\(s\) contado\(s\), desde 10\/12\/2026/)).toBeInTheDocument();
  unmount();

  vi.mocked(getPlatformUsage).mockResolvedValueOnce({ ...summary, primeiroRegistro: null });
  render(<SystemUsagePanel session={superAdmin} />, { wrapper });
  expect(await screen.findByText(/Ainda não há uso contado/)).toBeInTheDocument();
});

it('exporta a planilha com as linhas visíveis e os filtros aplicados', async () => {
  const user = userEvent.setup();
  vi.mocked(getPlatformUsage).mockResolvedValue(summary);
  render(<SystemUsagePanel session={superAdmin} companyName="Clínica Padrão" />, { wrapper });
  await screen.findByRole('table', { name: 'Uso por tela e funcionalidade' });
  await user.selectOptions(screen.getByLabelText('Tipo'), 'tela');
  await user.click(screen.getByRole('button', { name: 'Exportar planilha' }));

  await waitFor(() => expect(exportSystemUsage).toHaveBeenCalledTimes(1));
  const options = vi.mocked(exportSystemUsage).mock.calls[0][0];
  expect(options.companyName).toBe('Clínica Padrão');
  expect(options.sessionToken).toBe('token');
  expect(options.items.map((item) => item.nome)).toEqual(['Pacientes', 'Agenda e notificações']);
  expect(options.filterLines).toEqual(['Tipo: Só telas']);
});

it('avisa quando a planilha não pode ser gerada', async () => {
  const user = userEvent.setup();
  vi.mocked(getPlatformUsage).mockResolvedValue(summary);
  vi.mocked(exportSystemUsage).mockRejectedValueOnce(new Error('falha'));
  render(<SystemUsagePanel session={superAdmin} />, { wrapper });
  await screen.findByRole('table', { name: 'Uso por tela e funcionalidade' });
  await user.click(screen.getByRole('button', { name: 'Exportar planilha' }));
  expect(await screen.findByText('Não foi possível gerar a planilha. Tente novamente.')).toBeInTheDocument();
});

const manyItems = Array.from({ length: 45 }, (_, index) => ({
  chave: `tela:item-${index}`, tipo: 'tela' as const, nome: `Item ${String(index).padStart(2, '0')}`, total: 45 - index, totalAnterior: 0,
  ultimoUso: '2026-12-17', diasSemUso: index, porDia: [], porClinica: [],
}));
const longSummary: PlatformUsageSummary = {
  ...summary, inicio: '2026-11-18', total: 30, itens: manyItems,
  porDia: [{ dia: '2026-11-18', total: 4 }, { dia: '2026-12-01', total: 9 }, { dia: '2026-12-17', total: 2 }],
};

it('pagina a listagem com 20, 50 ou 100 por página e volta para a primeira página ao buscar', async () => {
  const user = userEvent.setup();
  vi.mocked(getPlatformUsage).mockResolvedValue(longSummary);
  render(<SystemUsagePanel session={superAdmin} />, { wrapper });
  const table = await screen.findByRole('table', { name: 'Uso por tela e funcionalidade' });
  const names = () => within(table).getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell')[0].textContent);
  const pager = screen.getByRole('group', { name: 'Paginação: telas e funcionalidades' });

  expect(names()).toHaveLength(20);
  expect(names()[0]).toBe('Item 00');
  expect(pager).toHaveTextContent('1-20 de 45');
  expect(within(pager).getAllByRole('option').map((option) => option.textContent)).toEqual(['20', '50', '100']);

  await user.click(within(pager).getByRole('button', { name: 'Próxima página' }));
  expect(names()[0]).toBe('Item 20');
  await user.click(within(pager).getByRole('button', { name: 'Última página' }));
  expect(names()).toHaveLength(5);
  expect(pager).toHaveTextContent('41-45 de 45');

  await user.type(screen.getByRole('searchbox', { name: 'Buscar tela ou funcionalidade' }), 'Item 4');
  expect(names()).toEqual(['Item 40', 'Item 41', 'Item 42', 'Item 43', 'Item 44']);
  expect(pager).toHaveTextContent('1-5 de 5');
  await user.clear(screen.getByRole('searchbox', { name: 'Buscar tela ou funcionalidade' }));

  await user.selectOptions(within(pager).getByLabelText('Por página'), '50');
  expect(names()).toHaveLength(45);
  expect(within(pager).getByText('Página 1 de 1')).toBeInTheDocument();
});

it('mostra a tabela de dados do período mais recente para o mais antigo, ordenável e paginada', async () => {
  const user = userEvent.setup();
  vi.mocked(getPlatformUsage).mockResolvedValue(longSummary);
  render(<SystemUsagePanel session={superAdmin} />, { wrapper });
  const data = await screen.findByRole('table', { name: 'Acessos por período' });
  const days = () => within(data).getAllByRole('row').slice(1).map((row) => within(row).getByRole('rowheader').textContent);
  const pager = screen.getByRole('group', { name: 'Paginação: acessos por período' });

  expect(within(data).getByRole('columnheader', { name: /Período/ })).toHaveAttribute('aria-sort', 'descending');
  expect(days()).toHaveLength(20);
  expect(days()[0]).toBe('17/12/2026');
  expect(pager).toHaveTextContent('1-20 de 30');
  await user.click(within(pager).getByRole('button', { name: 'Próxima página' }));
  expect(days().at(-1)).toBe('18/11/2026');

  await user.click(within(data).getByRole('button', { name: /Período/ }));
  expect(days()[0]).toBe('18/11/2026');
  expect(pager).toHaveTextContent('1-20 de 30');

  await user.click(within(data).getByRole('button', { name: /Acessos/ }));
  expect(days().slice(0, 3)).toEqual(['01/12/2026', '18/11/2026', '17/12/2026']);

  await user.selectOptions(within(pager).getByLabelText('Por página'), '100');
  expect(days()).toHaveLength(30);
});
