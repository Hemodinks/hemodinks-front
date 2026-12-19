import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { confirmImportacaoPacientes, previewImportacaoPacientes, type ImportacaoPacientes } from '../../services';
import { PatientImportDialog } from './PatientImportDialog';

vi.mock('../../services', () => ({ previewImportacaoPacientes: vi.fn(), confirmImportacaoPacientes: vi.fn() }));

const previa = (extra: Partial<ImportacaoPacientes> = {}): ImportacaoPacientes => ({
  confirmada: false, importados: 0,
  resumo: { linhas: 3, validas: 1, duplicadas: 1, invalidas: 1 },
  itens: [
    { linha: 2, nome: 'Ana Souza', situacao: 'valido', mensagem: null },
    { linha: 3, nome: 'Bruno Lima', situacao: 'possivel-duplicado', mensagem: 'Já existe paciente com este nome.' },
    { linha: 4, nome: '', situacao: 'invalido', mensagem: 'Nome não informado.' },
  ],
  ...extra,
});

const setup = () => {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const onImported = vi.fn();
  const onClose = vi.fn();
  render(<QueryClientProvider client={client}><PatientImportDialog token="t" onImported={onImported} onClose={onClose} /></QueryClientProvider>);
  return { onImported, onClose };
};
const file = new File(['nome\nAna Souza'], 'pacientes.csv', { type: 'text/csv' });
const input = () => screen.getByLabelText('Planilha de pacientes');

describe('PatientImportDialog (#544)', () => {
  beforeEach(() => { vi.mocked(previewImportacaoPacientes).mockReset(); vi.mocked(confirmImportacaoPacientes).mockReset(); });

  it('mostra a prévia com os motivos e só importa após confirmar', async () => {
    vi.mocked(previewImportacaoPacientes).mockResolvedValue(previa());
    vi.mocked(confirmImportacaoPacientes).mockResolvedValue(previa({
      confirmada: true, importados: 1, itens: [{ linha: 2, nome: 'Ana Souza', situacao: 'importado', mensagem: null }, ...previa().itens.slice(1)],
    }));
    const { onImported } = setup();

    await userEvent.upload(input(), file);

    const resumo = await screen.findByLabelText('Resumo da importação');
    expect(within(resumo).getByText('Prontos para importar').nextSibling).toHaveTextContent('1');
    expect(screen.getAllByRole('row')[2]).toHaveTextContent('Possível duplicadoJá existe paciente com este nome.');
    expect(confirmImportacaoPacientes).not.toHaveBeenCalled();

    await userEvent.click(screen.getByLabelText('Mostrar só as linhas com aviso ou que ficam de fora'));
    expect(screen.queryByText('Ana Souza')).not.toBeInTheDocument();
    expect(screen.getByText('Nome não informado.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Importar 1 paciente' }));

    expect(await screen.findByText(/1 paciente importado com sucesso\. 2 linhas ficaram de fora/)).toBeInTheDocument();
    expect(confirmImportacaoPacientes).toHaveBeenCalledWith('t', file);
    expect(onImported).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /^Importar \d/ })).not.toBeInTheDocument();
  });

  it('destaca no filtro a linha que entra com campo opcional em branco', async () => {
    vi.mocked(previewImportacaoPacientes).mockResolvedValue(previa({
      resumo: { linhas: 2, validas: 2, duplicadas: 0, invalidas: 0 },
      itens: [
        { linha: 2, nome: 'Ana Souza', situacao: 'valido', mensagem: null },
        { linha: 3, nome: 'Rui Idoso', situacao: 'valido', mensagem: 'Valor inválido no arquivo, fica em branco: telefone.' },
      ],
    }));
    setup();
    await userEvent.upload(input(), file);

    await userEvent.click(await screen.findByLabelText('Mostrar só as linhas com aviso ou que ficam de fora'));
    expect(screen.queryByText('Ana Souza')).not.toBeInTheDocument();
    expect(screen.getByRole('row', { name: /Rui Idoso/ })).toHaveTextContent('Pronto para importarValor inválido no arquivo, fica em branco: telefone.');
    expect(screen.getByRole('button', { name: 'Importar 2 pacientes' })).toBeEnabled();
  });

  it('não deixa confirmar sem linhas prontas e mostra o erro da API no arquivo seguinte', async () => {
    vi.mocked(previewImportacaoPacientes).mockResolvedValueOnce(previa({ resumo: { linhas: 3, validas: 0, duplicadas: 2, invalidas: 1 } }));
    const { onImported } = setup();
    await userEvent.upload(input(), file);
    expect(await screen.findByRole('button', { name: 'Importar 0 pacientes' })).toBeDisabled();

    vi.mocked(previewImportacaoPacientes).mockRejectedValueOnce(new Error('Cabeçalho não reconhecido.'));
    await userEvent.upload(input(), new File(['x'], 'outro.csv'));
    expect(await screen.findByText('Cabeçalho não reconhecido.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Resumo da importação')).not.toBeInTheDocument();
    expect(onImported).not.toHaveBeenCalled();
  });

  it('explica as regras antes do arquivo e fecha pelo Cancelar', async () => {
    const { onClose } = setup();
    expect(screen.getByText(/precisam já estar cadastrados na clínica/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalled();
  });
});
