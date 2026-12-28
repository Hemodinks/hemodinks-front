import { useState, type ComponentProps } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render as renderBase, screen, waitFor, within, type RenderOptions } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { basePaciente } from '../../test/appTestData';
import { PatientForm } from './PatientForm';
import { getPacienteFormData } from './patientUtils';
import type { PacienteFormData } from '../../types';

// #517: a seção financeira busca os motivos de glosa com react-query; todo render ganha um QueryClient.
const render = (ui: React.ReactElement, options?: RenderOptions) => renderBase(ui, {
  wrapper: ({ children }) => <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>, ...options,
});

// A aba da trilha tem testes próprios; aqui só a troca de abas.
vi.mock('./form/PatientAuditSection', () => ({ PatientAuditSection: () => <p>Conteúdo da trilha</p> }));
vi.mock('./usePatientFormExport', () => ({
  usePatientFormExport: () => ({ exportLoading: null, exportError: '', handleExport: vi.fn() }),
}));

function props(overrides: Partial<ComponentProps<typeof PatientForm>> = {}): ComponentProps<typeof PatientForm> {
  return {
    canEditPatients: true, editingPacienteId: basePaciente.id, editingPaciente: basePaciente,
    patientReadOnly: false, pacienteFormData: getPacienteFormData(basePaciente), pacienteFormError: '',
    pacienteFormLoading: false, pendingPatientFiles: [], patientFileInputKey: 0, sessionToken: 'test-token',
    hospitais: [{ id: 1, nome: basePaciente.hospital! }], hospitaisError: '', medicalUsers: [{ id: 1, nome: 'Dra. Ana', email: 'ana@example.invalid' }],
    convenios: [], conveniosError: '', opmeFornecedores: [], opmeFornecedoresError: '', isMedical: false,
    companyName: 'Clínica de teste', setPacienteFormData: vi.fn(), onClose: vi.fn(), onSubmit: vi.fn(),
    onOpenCbhpmModal: vi.fn(), onRemovePacienteProcedimento: vi.fn(), onPacienteFilesChange: vi.fn(),
    onRemovePendingPatientFile: vi.fn(), onDeletePacienteArquivo: vi.fn(), ...overrides,
  };
}

describe('PatientForm: permissões e operações em andamento', () => {
  it.each([null, basePaciente.id])('impede envio manual invertido, preserva valores e revalida ambas as datas (%s)', async editingPacienteId => {
    const submit = vi.fn(event => event.preventDefault());
    function Form() {
      const [data, setData] = useState<PacienteFormData>({ ...getPacienteFormData(basePaciente), data: '10/10/2026', dataAtendimento: '09/10/2026' });
      return <PatientForm {...props({ editingPacienteId, pacienteFormData: data, setPacienteFormData: setData, onSubmit: submit })} />;
    }
    const user = userEvent.setup();
    render(<Form />);
    const request = screen.getByLabelText('Data da Solicitação', { exact: true });
    const consolidated = screen.getByLabelText('Cirurgias Consolidadas', { exact: true });
    const picker = screen.getByLabelText('Selecionar cirurgias consolidadas');
    const message = 'A data da consolidação não pode ser anterior à data da solicitação.';
    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(consolidated).toHaveAccessibleDescription(message);
    expect(consolidated).toHaveAttribute('aria-invalid', 'true');
    expect(picker).toHaveAttribute('min', '2026-10-10');
    expect(consolidated).toHaveValue('09/10/2026');
    await user.click(screen.getByRole('button', { name: editingPacienteId ? 'Salvar alterações' : 'Cadastrar paciente' }));
    expect(submit).not.toHaveBeenCalled();
    await user.clear(consolidated); await user.type(consolidated, '10102026');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: editingPacienteId ? 'Salvar alterações' : 'Cadastrar paciente' }));
    expect(submit).toHaveBeenCalledOnce();
    await user.clear(request); await user.type(request, '11102026');
    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(consolidated).toHaveValue('10/10/2026');
    await user.clear(request);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(picker).not.toHaveAttribute('min');
    expect(consolidated).not.toHaveAttribute('required');
    expect(request).not.toHaveAttribute('required');
  });

  it('seleciona Urgência na edição e permite trocar o tipo de cirurgia', async () => {
    const input = props({ pacienteFormData: getPacienteFormData({ ...basePaciente, tipoCirurgia: 'Urgencia' }) });
    render(<PatientForm {...input} />);
    expect(screen.getByRole('radio', { name: 'Urgência' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Eletiva' })).not.toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'Eletiva' }));
    const update = vi.mocked(input.setPacienteFormData).mock.calls.at(-1)![0];
    expect(typeof update === 'function' ? update(input.pacienteFormData) : update).toMatchObject({ tipoCirurgia: 'Eletiva' });
  });

  it.each([{ patientReadOnly: true }, { canEditPatients: false }, { pacienteFormLoading: true }])('bloqueia tipo de cirurgia durante consulta ou salvamento %j', (state) => {
    render(<PatientForm {...props(state)} />);
    expect(screen.getByRole('radio', { name: 'Eletiva' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Urgência' })).toBeDisabled();
  });

  it.each([{ patientReadOnly: true }, { canEditPatients: false }])('preserva consulta sem permitir edição: %j', async (permissions) => {
    const input = props(permissions);
    render(<PatientForm {...input} />);
    expect(screen.getByRole('heading', { name: 'Visualizar paciente' })).toBeVisible();
    expect(screen.getByLabelText('Paciente', { exact: true })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'Hospital' })).toBeDisabled();
    expect(screen.getByLabelText('Selecionar data da solicitação')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Adicionar procedimento' })).toBeDisabled();
    expect(screen.queryByLabelText('Arquivos do paciente')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Salvar alterações' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Exportar ficha PDF' })).toBeEnabled();
    await userEvent.click(screen.getByRole('button', { name: 'Voltar à listagem' }));
    expect(input.onClose).toHaveBeenCalledOnce();
  });

  it('bloqueia edição, saída e novos envios enquanto salva, sem perder os dados da ficha', async () => {
    const input = props({ pacienteFormLoading: true });
    const { container } = render(<PatientForm {...input} />);
    expect(container.querySelector('form')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByLabelText('Paciente', { exact: true })).toHaveValue(basePaciente.nomePaciente);
    expect(screen.getByLabelText('Paciente', { exact: true })).toBeDisabled();
    expect(screen.getByLabelText('Arquivos do paciente')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Voltar para lista' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Salvando...' }));
    expect(input.onSubmit).not.toHaveBeenCalled();
  });
});


describe('PatientForm: data da consolidação pendente', () => {
  const forbidden = 'Não é permitido apagar a data de uma cirurgia já consolidada. Corrija o ano da data da consolidação para um valor entre 2025 e 2027.';

  it('exibe em toast o bloqueio de apagar a data e mantém como alerta o erro sem campo na ficha', () => {
    const view = render(<PatientForm {...props({ pacienteFormError: forbidden })} />);
    const toast = screen.getByRole('alert');
    expect(toast).toHaveTextContent(forbidden);
    expect(toast).toHaveClass('toast-message');

    view.rerender(<PatientForm {...props({ pacienteFormError: 'Não foi possível salvar o paciente.' })} />);
    expect(screen.getByRole('alert')).not.toHaveClass('toast-message');
  });

  it.each([['8202-05-20', '20/05/8202'], ['2026-11-10', '10/11/2026']])('apagar a data já consolidada (%s) não trava o envio no campo, para a validação do salvar exibir o toast', async (apiDate, displayDate) => {
    const submit = vi.fn(event => event.preventDefault());
    function Form() {
      const [data, setData] = useState<PacienteFormData>({
        ...getPacienteFormData({ ...basePaciente, data: null, dataAtendimento: apiDate }) });
      return <PatientForm {...props({ pacienteFormData: data, setPacienteFormData: setData, onSubmit: submit })} />;
    }
    const user = userEvent.setup();
    render(<Form />);
    const consolidated = screen.getByLabelText('Cirurgias Consolidadas', { exact: true });
    expect(consolidated).toHaveValue(displayDate);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    await user.clear(consolidated);
    expect(consolidated).not.toHaveAttribute('aria-invalid', 'true');
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(submit).toHaveBeenCalledOnce();
  });
});

describe('PatientForm: erro ao salvar leva ao campo', () => {
  it.each([
    ['Selecione um hospital.', 'Hospital'],
    ['Informe o fornecedor de OPME: a clínica exige esse dado para salvar o paciente.', 'Fornecedor OPME'],
    ['Selecione um cirurgião ou ao menos um médico auxiliar.', 'Cirurgião'],
  ])('"%s": foca e destaca "%s", com a mensagem logo abaixo do campo', async (message, label) => {
    const user = userEvent.setup();
    render(<PatientForm {...props({ pacienteFormError: message })} />);
    const field = screen.getByLabelText(label, { exact: true });
    await waitFor(() => expect(field).toHaveFocus());
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field.closest('.patient-form-slot')).toHaveClass('patient-field-attention');
    const hint = screen.getByRole('alert');
    expect(hint).toHaveClass('patient-field-attention-message');
    expect(hint).toHaveTextContent(message);
    expect(field.closest('.patient-form-slot')).toContainElement(hint);
    expect(field).toHaveAccessibleDescription(message);

    await user.type(field, 'x');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(field.closest('.patient-form-slot')).not.toHaveClass('patient-field-attention');
    expect(field).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('procedimento faltando: foca o botão de selecionar procedimentos', async () => {
    render(<PatientForm {...props({ pacienteFormError: 'Selecione ao menos um procedimento.' })} />);
    const button = document.querySelector<HTMLElement>('.procedure-select-button');
    await waitFor(() => expect(button).toHaveFocus());
  });

  it('ficha somente leitura: sem campo editável, a mensagem fica no rodapé', async () => {
    render(<PatientForm {...props({ pacienteFormError: 'Selecione um cirurgião ou ao menos um médico auxiliar.', patientReadOnly: true })} />);
    await waitFor(() => expect(screen.getByRole('alert')).not.toHaveClass('patient-field-attention-message'));
  });
});

describe('issue174: opcoes da equipe', () => {
  it('oferece principal como auxiliar e nao oferece auxiliar repetido', async () => {
    const input = props();
    input.pacienteFormData = { ...input.pacienteFormData, medicoUserId: 1, medico: 'Dra. Ana',
      medicoAuxiliar1UserId: null, medicoAuxiliar1: '', medicoAuxiliar2UserId: null, medicoAuxiliar2: '' };
    const { rerender } = render(<PatientForm {...input} />);
    await userEvent.click(screen.getByRole('combobox', { name: 'Médico auxiliar 1' }));
    expect(screen.getByRole('option', { name: 'Dra. Ana' })).toBeVisible();
    input.pacienteFormData = { ...input.pacienteFormData, medicoAuxiliar1UserId: 1, medicoAuxiliar1: 'Dra. Ana' };
    rerender(<PatientForm {...input} />);
    await userEvent.click(screen.getByRole('combobox', { name: 'Médico auxiliar 2' }));
    expect(screen.queryByRole('option', { name: 'Dra. Ana' })).not.toBeInTheDocument();
  });
});

describe('PatientForm: trilha de auditoria (#315)', () => {
  const withQuery = (ui: React.ReactElement) => renderBase(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

  it('mostra a aba só para quem pode ver a auditoria e só em paciente já cadastrado', () => {
    const view = withQuery(<PatientForm {...props({ canViewAudit: true })} />);
    expect(screen.getByRole('tab', { name: 'Trilha de auditoria' })).toBeInTheDocument();
    view.unmount();

    const notAdmin = withQuery(<PatientForm {...props({ canViewAudit: false })} />);
    expect(screen.queryByRole('tab', { name: 'Trilha de auditoria' })).not.toBeInTheDocument();
    notAdmin.unmount();

    withQuery(<PatientForm {...props({ canViewAudit: true, editingPacienteId: null, editingPaciente: null })} />);
    expect(screen.queryByRole('tab', { name: 'Trilha de auditoria' })).not.toBeInTheDocument();
  });

  it('troca entre dados e trilha sem desmontar o formulário', async () => {
    withQuery(<PatientForm {...props({ canViewAudit: true })} />);
    const dataTab = screen.getByRole('tab', { name: 'Dados do paciente' });
    expect(dataTab).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(screen.getByRole('tab', { name: 'Trilha de auditoria' }));
    expect(screen.getByRole('tab', { name: 'Trilha de auditoria' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: 'Trilha de auditoria' })).toBeInTheDocument();
    // O formulário continua montado (escondido) para não perder alterações.
    expect(document.getElementById('patient-tabpanel-dados')).toHaveAttribute('hidden');
    await userEvent.click(dataTab);
    expect(document.getElementById('patient-tabpanel-dados')).not.toHaveAttribute('hidden');
  });
});

describe('PatientForm: layout da ficha', () => {
  it('em "Novo paciente" só mostra a exportação da ficha quando já há dados para exportar', () => {
    const empty = { ...getPacienteFormData(basePaciente), nomePaciente: '', hospital: '', procedimentos: [] };
    const { unmount } = render(<PatientForm {...props({ editingPacienteId: null, editingPaciente: null, pacienteFormData: empty })} />);
    expect(screen.queryByRole('group', { name: 'Exportar ficha individual' })).not.toBeInTheDocument();
    unmount();
    render(<PatientForm {...props({ editingPacienteId: null, editingPaciente: null })} />);
    expect(screen.getByRole('button', { name: 'Exportar ficha PDF' })).toBeEnabled();
  });

  it('oferece índice das seções, leva o foco ao título escolhido e mantém os títulos das seções', async () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    render(<PatientForm {...props()} />);
    const nav = screen.getByRole('navigation', { name: 'Seções da ficha' });
    const titles = ['Dados principais', 'Dados da cirurgia', 'Equipe médica', 'Procedimentos', 'Financeiro', 'Informações complementares', 'Arquivos'];
    expect(within(nav).getAllByRole('button').map((button) => button.textContent)).toEqual(titles);
    for (const title of titles) expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    await userEvent.click(within(nav).getByRole('button', { name: 'Financeiro' }));
    expect(scrollIntoView).toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Financeiro' })).toHaveFocus();
    expect(within(nav).getByRole('button', { name: 'Financeiro' })).toHaveAttribute('aria-current', 'location');
  });

  it('"Paciente ativo" fica em Dados principais e o pagamento é um grupo próprio no Financeiro', () => {
    render(<PatientForm {...props()} />);
    const principal = screen.getByRole('region', { name: 'Dados principais' });
    expect(within(principal).getByLabelText('Paciente ativo')).toBeInTheDocument();
    const financeiro = screen.getByRole('region', { name: 'Financeiro' });
    expect(within(financeiro).queryByLabelText('Paciente ativo')).not.toBeInTheDocument();
    const pagamento = within(financeiro).getByRole('group', { name: 'Pagamento' });
    for (const label of ['Status Pago', 'Valor recebido/pago', 'Data do Pagamento']) expect(within(pagamento).getByLabelText(label)).toBeInTheDocument();
    expect(screen.queryByText('Observacoes')).not.toBeInTheDocument();
  });
});
