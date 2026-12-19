import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteConvenioPreco, getCbhpmGeral, getConvenioPrecos, getConvenios, getValorCombinadoConfiguracao, saveConvenioPreco, updateConvenioPercentual, updateConvenioPrazoRecursoGlosa, updateModeloValorCombinado, type ConvenioPreco } from '../../services';
import { mockSession } from '../../test/appTestData';
import { AgreedValueSettingsPanel } from './AgreedValueSettingsPanel';
import { ConvenioPricesPanel } from './ConvenioPricesPanel';
import { ConvenioRulesPanel } from './ConvenioRulesPanel';

vi.mock('../../services', () => ({
  deleteConvenioPreco: vi.fn(), getCbhpmGeral: vi.fn(), getConvenioPrecos: vi.fn(), getConvenios: vi.fn(), getValorCombinadoConfiguracao: vi.fn(),
  saveConvenioPreco: vi.fn(), updateConvenioPercentual: vi.fn(), updateConvenioPrazoRecursoGlosa: vi.fn(), updateModeloValorCombinado: vi.fn(),
}));

const config = { modelo: 'percentual-por-convenio' as const, percentualPadrao: 50, convenios: [{ convenioId: 7, convenio: 'Unimed', percentualDemais: 70 }, { convenioId: 1, convenio: 'Amil', percentualDemais: null }] };
const price: ConvenioPreco = { id: 3, convenioId: 7, cbhpmCodigo: '31401015', valorNegociado: 10000, percentualPrincipal: 100, percentualAuxiliar1: 30, percentualAuxiliar2: 20, vigenciaInicio: '2026-01-01T00:00:00', vigenciaFinal: null, ativo: true };
const procedure = { id: 9, codigo: '40813185', procedimento: 'Angiografia medular', porte: '8C', valorReferencia: 1200 };
const wrap = (node: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{node}</QueryClientProvider>);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getValorCombinadoConfiguracao).mockResolvedValue(config);
  vi.mocked(getConvenios).mockResolvedValue([
    { idConvenio: 7, descricaoConvenio: 'Unimed', prazoRecursoGlosaDias: 30 }, { idConvenio: 1, descricaoConvenio: 'Amil', prazoRecursoGlosaDias: null },
  ]);
  vi.mocked(getConvenioPrecos).mockResolvedValue([price]);
  vi.mocked(getCbhpmGeral).mockResolvedValue({ items: [procedure], page: 1, pageSize: 20, totalItems: 1, totalPages: 1 });
  vi.mocked(saveConvenioPreco).mockResolvedValue({ ...price, valorNegociado: 12000 });
  vi.mocked(deleteConvenioPreco).mockResolvedValue(undefined);
});

describe('modelo de cálculo', () => {
  it('só oferece salvar depois de escolher outro modelo', async () => {
    const user = userEvent.setup();
    vi.mocked(updateModeloValorCombinado).mockResolvedValue({ ...config, modelo: 'soma-integral' });
    wrap(<AgreedValueSettingsPanel session={mockSession()} />);
    expect(await screen.findByRole('radio', { name: 'Percentual por convênio' })).toBeChecked();
    expect(screen.queryByRole('button', { name: 'Salvar modelo' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Somar tudo a 100%' }));
    await user.click(screen.getByRole('button', { name: 'Salvar modelo' }));
    expect(updateModeloValorCombinado).toHaveBeenCalledWith('jwt-token', 'soma-integral');
    expect(await screen.findByText('Modelo da clínica salvo: Somar tudo a 100%.')).toBeInTheDocument();
  });
});

describe('regras de cada convênio', () => {
  const open = async (name: RegExp) => {
    const user = userEvent.setup();
    wrap(<ConvenioRulesPanel session={mockSession()} />);
    await user.click(await screen.findByRole('button', { name }));
    return user;
  };
  const percentage = () => screen.getByLabelText('Demais procedimentos da cirurgia');
  const days = () => screen.getByLabelText('Prazo para recorrer de glosa');
  const save = () => screen.getByRole('button', { name: 'Salvar regras' });

  it('salva percentual e prazo com um botão só e envia apenas o que mudou', async () => {
    vi.mocked(updateConvenioPercentual).mockResolvedValue({ convenioId: 1, convenio: 'Amil', percentualDemais: 62.5 });
    vi.mocked(updateConvenioPrazoRecursoGlosa).mockResolvedValue({ idConvenio: 1, descricaoConvenio: 'Amil', prazoRecursoGlosaDias: 45 });
    const user = await open(/^Amil/);
    expect(save()).toBeDisabled();
    await user.type(days(), '45');
    await user.click(save());
    expect(updateConvenioPrazoRecursoGlosa).toHaveBeenCalledWith('jwt-token', 1, 45);
    expect(updateConvenioPercentual).not.toHaveBeenCalled();
    expect(await screen.findByText('Regras de Amil salvas.')).toBeInTheDocument();
    await user.type(percentage(), '62,5');
    await user.click(save());
    await waitFor(() => expect(updateConvenioPercentual).toHaveBeenCalledWith('jwt-token', 1, 62.5));
    expect(await screen.findByRole('button', { name: /^Amil.*62,5%.*45 dias para recurso/ })).toBeInTheDocument();
    expect(updateConvenioPrazoRecursoGlosa).toHaveBeenCalledTimes(1);
  });

  it('recusa valores fora do limite, e vazio remove o prazo e volta ao percentual padrão', async () => {
    vi.mocked(updateConvenioPercentual).mockResolvedValue({ convenioId: 7, convenio: 'Unimed', percentualDemais: null });
    vi.mocked(updateConvenioPrazoRecursoGlosa).mockResolvedValue({ idConvenio: 7, descricaoConvenio: 'Unimed', prazoRecursoGlosaDias: null });
    const user = await open(/^Unimed/);
    await user.clear(percentage());
    await user.type(percentage(), '101');
    expect(screen.getByText('Use um número de 0 a 100.')).toBeInTheDocument();
    expect(save()).toBeDisabled();
    await user.clear(percentage());
    await user.clear(days());
    await user.type(days(), '400');
    expect(save()).toBeDisabled();
    await user.clear(days());
    await user.click(save());
    expect(await screen.findByRole('button', { name: /^Unimed.*50% \(padrão\).*Sem prazo de recurso/ })).toBeInTheDocument();
    expect(updateConvenioPercentual).toHaveBeenCalledWith('jwt-token', 7, null);
    expect(updateConvenioPrazoRecursoGlosa).toHaveBeenCalledWith('jwt-token', 7, null);
  });

  it('guarda o que falta salvar ao trocar de convênio', async () => {
    const user = await open(/^Amil/);
    await user.type(days(), '45');
    await user.click(screen.getByRole('button', { name: /^Unimed/ }));
    expect(days()).toHaveValue('30');
    await user.click(screen.getByRole('button', { name: /^Amil.*Não salvo/ }));
    expect(days()).toHaveValue('45');
  });

  it('se uma das gravações falhar, mantém só a que falhou como não salva', async () => {
    vi.mocked(updateConvenioPercentual).mockResolvedValue({ convenioId: 7, convenio: 'Unimed', percentualDemais: 80 });
    vi.mocked(updateConvenioPrazoRecursoGlosa).mockRejectedValue(new Error('Falha ao salvar o prazo.'));
    const user = await open(/^Unimed/);
    await user.clear(percentage());
    await user.type(percentage(), '80');
    await user.clear(days());
    await user.type(days(), '60');
    await user.click(save());
    expect(await screen.findByText('Falha ao salvar o prazo.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Unimed.*80%.*30 dias.*Não salvo/ })).toBeInTheDocument();
    await user.click(save());
    await waitFor(() => expect(updateConvenioPrazoRecursoGlosa).toHaveBeenCalledTimes(2));
    expect(updateConvenioPercentual).toHaveBeenCalledTimes(1);
  });

  it('na soma integral, o percentual aparece sem uso e o prazo continua editável', async () => {
    vi.mocked(getValorCombinadoConfiguracao).mockResolvedValue({ ...config, modelo: 'soma-integral' });
    await open(/^Unimed/);
    expect(percentage()).toBeDisabled();
    expect(screen.getByText(/a clínica soma tudo a 100%/)).toBeInTheDocument();
    expect(days()).toBeEnabled();
  });

  it('sem a configuração do valor combinado, ainda permite editar o prazo', async () => {
    vi.mocked(getValorCombinadoConfiguracao).mockRejectedValue(new Error('indisponível'));
    await open(/^Unimed/);
    expect(screen.queryByLabelText('Demais procedimentos da cirurgia')).not.toBeInTheDocument();
    expect(days()).toHaveValue('30');
  });
});

describe('preços negociados', () => {
  const open = async () => {
    const user = userEvent.setup();
    wrap(<ConvenioPricesPanel session={mockSession()} convenio={{ id: 7, name: 'Unimed' }} />);
    await screen.findByRole('table', { name: 'Preços de Unimed' });
    return user;
  };

  it('edita o valor e preserva os percentuais de auxiliares já cadastrados', async () => {
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Editar preço de 31401015' }));
    const value = within(screen.getByRole('dialog')).getByLabelText('Valor negociado');
    await user.clear(value);
    await user.type(value, '1200000');
    await user.click(screen.getByRole('button', { name: 'Salvar preço' }));
    expect(saveConvenioPreco).toHaveBeenCalledWith('jwt-token', expect.objectContaining({
      id: 3, convenioId: 7, cbhpmCodigo: '31401015', valorNegociado: 12000, percentualAuxiliar1: 30, percentualAuxiliar2: 20, vigenciaInicio: '2026-01-01T00:00:00', vigenciaFinal: null,
    }));
    expect(await screen.findByText(/Preço de 31401015 salvo/)).toBeInTheDocument();
  });

  it('não salva sem procedimento, valor e início', async () => {
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Novo preço' }));
    await user.click(screen.getByRole('button', { name: 'Salvar preço' }));
    expect(screen.getByText('Informe o valor negociado.')).toBeInTheDocument();
    expect(saveConvenioPreco).not.toHaveBeenCalled();
  });

  it('escolhe o procedimento digitando ou pela lista, sem quantidade nem cadastro manual', async () => {
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Novo preço' }));
    await user.type(screen.getByRole('combobox', { name: 'Procedimento' }), 'angio');
    await user.click(await screen.findByRole('option', { name: '40813185 - Angiografia medular' }));
    expect(screen.getByRole('group', { name: 'Procedimento escolhido' })).toHaveTextContent('Angiografia medular');

    await user.click(screen.getByRole('button', { name: 'Trocar procedimento' }));
    await user.click(screen.getByRole('button', { name: 'Ver lista de procedimentos' }));
    const picker = await screen.findByRole('dialog', { name: 'Selecionar procedimento' }, { timeout: 5000 });
    expect(within(picker).queryByRole('button', { name: 'Cadastrar manualmente' })).not.toBeInTheDocument();
    expect(within(picker).queryByRole('button', { name: 'Aumentar quantidade' })).not.toBeInTheDocument();
    await user.click(await within(picker).findByRole('button', { name: 'Escolher 40813185' }));
    expect(screen.queryByRole('dialog', { name: 'Selecionar procedimento' })).not.toBeInTheDocument();

    await user.type(screen.getByLabelText('Valor negociado'), '420000');
    await user.type(screen.getByLabelText('Vale a partir de'), '01012026');
    await user.click(screen.getByRole('button', { name: 'Salvar preço' }));
    expect(saveConvenioPreco).toHaveBeenCalledWith('jwt-token', expect.objectContaining({ cbhpmCodigo: '40813185', valorNegociado: 4200, vigenciaInicio: '2026-01-01T00:00:00' }));
  }, 15_000);

  it('pede confirmação antes de excluir', async () => {
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Excluir preço de 31401015' }));
    expect(deleteConvenioPreco).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Excluir' }));
    expect(deleteConvenioPreco).toHaveBeenCalledWith('jwt-token', 3);
    expect(await screen.findByText('Preço excluído.')).toBeInTheDocument();
  });
});
