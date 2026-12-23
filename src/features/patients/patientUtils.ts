import { getConsolidationYearError } from '../../shared/utils/consolidationDate';
import type { Paciente, PacienteFormData, PacientePayload, PacienteProcedimento } from '../../types';
import type { PacienteFilters } from '../../appTypes';
import {
  DEFAULT_PATIENT_BIRTH_DATE,
  formatCpfInput,
  formatCurrencyInput,
  formatPhoneInput,
  getLocalBrazilPhoneDigits,
  isValidBirthDate,
  isValidBrazilMobilePhone,
  isValidEmail,
  isValidDate,
  normalizeCpfForPayload,
  normalizePhoneForPayload,
  parseDisplayDate,
  toDatePickerValue,
  toDisplayDate,
} from '../../shared/utils/formatters';

export const emptyPacienteForm: PacienteFormData = {
  tipoCirurgia: 'EmAutorizacao',
  data: '',
  dataAtendimento: '',
  nomePaciente: '',
  diagnostico: '',
  tratamentoMedico: '',
  cpf: '',
  email: '',
  telefone: '',
  emailContato: '',
  fotoPerfil: null,
  dataNascimento: '',
  hospitalId: null,
  hospital: '',
  medicoUserId: null,
  medico: '',
  medicoAuxiliar1UserId: null,
  medicoAuxiliar1: '',
  medicoAuxiliar2UserId: null,
  medicoAuxiliar2: '',
  convenioId: null,
  convenio: '',
  opmeFornecedorId: null,
  opmeFornecedor: '',
  cbhpmCodigo: '',
  cbhpmPorte: '',
  procedimento: '',
  procedimentos: [],
  autorizacao: '',
  pagamento: '',
  repasseGlosa: '',
  statusPago: false,
  dataPagamento: '',
  dataGlosa: '',
  prazoRecursoGlosa: '',
  dataEnvioRecursoGlosa: '',
  motivoGlosaId: null,
  motivoGlosa: '',
  ativo: true,
  novaObservacao: '',
};

export const emptyPacienteFilters: PacienteFilters = {
  tipoCirurgia: '',
  statusCirurgia: '',
  medicoUserIds: [],
  convenioIds: [],
  procedimento: '',
  dataInicio: '',
  dataFinal: '',
  dataSolicitacaoInicio: '',
  dataSolicitacaoFinal: '',
  pendenciaDataConsolidacao: false,
  situacao: 'ativos',
};

export function getPacienteFilterQuery(filters: PacienteFilters) {
  return {
    ...(filters.tipoCirurgia ? { tipoCirurgia: filters.tipoCirurgia } : {}),
    ...(filters.statusCirurgia ? { statusCirurgia: filters.statusCirurgia } : {}),
    ...(filters.medicoUserIds.length ? { medicoUserIds: filters.medicoUserIds.join(',') } : {}),
    ...(filters.convenioIds.length ? { convenioIds: filters.convenioIds.join(',') } : {}),
    ...(filters.procedimento.trim() ? { procedimento: filters.procedimento.trim() } : {}),
    ...(toDatePickerValue(filters.dataInicio) ? { dataInicio: toDatePickerValue(filters.dataInicio) } : {}),
    ...(toDatePickerValue(filters.dataFinal) ? { dataFinal: toDatePickerValue(filters.dataFinal) } : {}),
    ...(toDatePickerValue(filters.dataSolicitacaoInicio) ? { dataSolicitacaoInicio: toDatePickerValue(filters.dataSolicitacaoInicio) } : {}),
    ...(toDatePickerValue(filters.dataSolicitacaoFinal) ? { dataSolicitacaoFinal: toDatePickerValue(filters.dataSolicitacaoFinal) } : {}),
    ...(filters.pendenciaDataConsolidacao ? { pendenciaDataConsolidacao: true } : {}),
    ...(filters.situacao && filters.situacao !== 'ativos' ? { situacao: filters.situacao } : {}),
  };
}

export function normalizeCbhpmCodigo(value?: string | null) {
  return value?.replace(/\D/g, '') ?? '';
}

function toApiDate(value: string) {
  const { day, month, year } = parseDisplayDate(value);
  return `${year}-${month}-${day}`;
}

// Datas que podem estar no futuro (prazo do recurso): basta ser válida.
const toOptionalApiDate = (value: string) => (value && isValidDate(value) ? toApiDate(value) : null);

export function normalizePacienteProcedimentos(procedimentos: PacienteProcedimento[]) {
  return procedimentos
    .map((item) => ({
      cbhpmCodigo: normalizeCbhpmCodigo(item.cbhpmCodigo) || null,
      cbhpmPorte: item.cbhpmPorte?.trim() || null,
      procedimento: item.procedimento.trim(),
      valorReferencia: item.valorReferencia ?? null,
    }))
    .filter((item) => item.procedimento);
}

export function getCurrencyInputValue(value: string) {
  const digits = value.replace(/\D/g, '');
  return digits ? Number(digits) / 100 : 0;
}

export function getCalculatedGlosaValue(estimatedValue: number, receivedValue: string) {
  if (estimatedValue <= 0 && !receivedValue.trim()) {
    return '';
  }

  const glosaValue = Math.max(0, estimatedValue - getCurrencyInputValue(receivedValue));
  return formatCurrencyInput(String(Math.round(glosaValue * 100)));
}

function getPacienteProcedimentosFromForm(data: PacienteFormData) {
  const procedimentos = normalizePacienteProcedimentos(data.procedimentos);
  if (procedimentos.length) {
    return procedimentos;
  }

  return normalizePacienteProcedimentos([
    {
      cbhpmCodigo: data.cbhpmCodigo,
      cbhpmPorte: data.cbhpmPorte,
      procedimento: data.procedimento,
    },
  ]);
}

export function getPacienteProcedimentosFromPaciente(paciente: Paciente) {
  return normalizePacienteProcedimentos(
    paciente.procedimentos?.length
      ? paciente.procedimentos
      : [
          {
            cbhpmCodigo: paciente.cbhpmCodigo,
            cbhpmPorte: paciente.cbhpmPorte,
            procedimento: paciente.procedimento || '',
          },
        ],
  );
}

export function withPrimaryProcedimento(data: PacienteFormData): PacienteFormData {
  const procedimentos = getPacienteProcedimentosFromForm(data);
  const first = procedimentos[0];

  return {
    ...data,
    procedimentos,
    cbhpmCodigo: first?.cbhpmCodigo || '',
    cbhpmPorte: first?.cbhpmPorte || '',
    procedimento: first?.procedimento || '',
  };
}

export function getPacienteFormData(paciente: Paciente): PacienteFormData {
  return withPrimaryProcedimento({
    tipoCirurgia: paciente.tipoCirurgia ?? undefined,
    data: toDisplayDate(paciente.data || ''),
    dataAtendimento: toDisplayDate(paciente.dataAtendimento || ''),
    dataAtendimentoOriginal: toDisplayDate(paciente.dataAtendimento || ''),
    dataDeclinio: paciente.dataDeclinio ?? null,
    motivoDeclinio: paciente.motivoDeclinio ?? null,
    descricaoMotivoDeclinio: paciente.descricaoMotivoDeclinio ?? null,
    nomePaciente: paciente.nomePaciente,
    diagnostico: paciente.diagnostico || '',
    tratamentoMedico: paciente.tratamentoMedico || '',
    cpf: formatCpfInput(paciente.cpf || ''),
    email: paciente.email,
    telefone: formatPhoneInput(paciente.telefone),
    emailContato: paciente.emailContato ?? '',
    fotoPerfil: paciente.fotoPerfil ?? null,
    dataNascimento: toDisplayDate(paciente.dataNascimento),
    hospitalId: paciente.hospitalId ?? null,
    hospital: paciente.hospital || '',
    medicoUserId: paciente.medicoUserId ?? null,
    medico: paciente.medico || '',
    medicoAuxiliar1UserId: paciente.medicoAuxiliar1UserId ?? null,
    medicoAuxiliar1: paciente.medicoAuxiliar1 || '',
    medicoAuxiliar2UserId: paciente.medicoAuxiliar2UserId ?? null,
    medicoAuxiliar2: paciente.medicoAuxiliar2 || '',
    convenioId: paciente.convenioId ?? null,
    convenio: paciente.convenio || '',
    opmeFornecedorId: paciente.opmeFornecedorId ?? null,
    opmeFornecedor: paciente.opmeFornecedor || '',
    cbhpmCodigo: normalizeCbhpmCodigo(paciente.cbhpmCodigo),
    cbhpmPorte: paciente.cbhpmPorte || '',
    procedimento: paciente.procedimento || '',
    procedimentos: getPacienteProcedimentosFromPaciente(paciente),
    autorizacao: paciente.autorizacao || '',
    pagamento: formatCurrencyInput(paciente.pagamento || ''),
    repasseGlosa: formatCurrencyInput(paciente.repasseGlosa || ''),
    statusPago: paciente.statusPago,
    dataPagamento: paciente.statusPago ? toDisplayDate(paciente.faturamento?.dataPagamento || '') : '',
    dataGlosa: toDisplayDate(paciente.faturamento?.dataGlosa),
    prazoRecursoGlosa: toDisplayDate(paciente.faturamento?.prazoRecursoGlosa),
    dataEnvioRecursoGlosa: toDisplayDate(paciente.faturamento?.dataEnvioRecursoGlosa),
    motivoGlosaId: paciente.faturamento?.motivoGlosaId ?? null,
    motivoGlosa: paciente.faturamento?.motivoGlosa ?? '',
    ativo: paciente.ativo,
    novaObservacao: '',
  });
}

export function getPatientChronologyError(data: Pick<PacienteFormData, 'data' | 'dataAtendimento'>) {
  // Compare normalized civil dates, never timestamps or localized strings.
  return data.data && data.dataAtendimento && isValidDate(data.data) && isValidDate(data.dataAtendimento)
    && toDatePickerValue(data.dataAtendimento) < toDatePickerValue(data.data)
    ? 'A data da consolidação não pode ser anterior à data da solicitação.' : '';
}

export function validatePacienteForm(data: PacienteFormData) {
  if (data.dataAtendimento && !isValidDate(data.dataAtendimento)) {
    return 'Informe uma data válida para Cirurgias Consolidadas.';
  }
  const chronologyError = getPatientChronologyError(data);
  if (chronologyError) return chronologyError;
  const consolidationYearError = getConsolidationYearError(data.dataAtendimento, data.dataAtendimentoOriginal);
  if (consolidationYearError) return consolidationYearError;
  if (!data.nomePaciente.trim()) {
    return 'Informe o nome do paciente.';
  }

  // Telefone é opcional; preenchido, precisa ser celular com DDD (é o número usado no WhatsApp).
  if (getLocalBrazilPhoneDigits(data.telefone) && !isValidBrazilMobilePhone(data.telefone)) {
    return 'Informe um celular brasileiro válido com DDD para o paciente.';
  }

  if (data.emailContato.trim() && !isValidEmail(data.emailContato.trim())) {
    return 'Informe um e-mail válido para o paciente.';
  }

  if (!data.hospitalId && !data.hospital.trim()) {
    return 'Selecione um hospital.';
  }

  if (![data.medicoUserId, data.medicoAuxiliar1UserId, data.medicoAuxiliar2UserId].some((id) => id != null)
    && ![data.medico, data.medicoAuxiliar1, data.medicoAuxiliar2].some((name) => name.trim())) {
    return 'Selecione um cirurgião ou ao menos um médico auxiliar.';
  }

  const duplicatedMedicalTeamError = getDuplicatedMedicalTeamError(data);
  if (duplicatedMedicalTeamError) {
    return duplicatedMedicalTeamError;
  }

  if (!getPacienteProcedimentosFromForm(data).length) {
    return 'Selecione ao menos um procedimento.';
  }

  return '';
}

export function getDuplicatedMedicalTeamError(data: PacienteFormData) {
  const medicalTeam = [
    { userId: data.medicoAuxiliar1UserId, name: data.medicoAuxiliar1 },
    { userId: data.medicoAuxiliar2UserId, name: data.medicoAuxiliar2 },
  ];
  const selectedUserIds = new Set<number>();
  const selectedNames = new Set<string>();

  for (const member of medicalTeam) {
    if (member.userId != null) {
      if (selectedUserIds.has(member.userId)) {
        return 'Os médicos auxiliares devem ser diferentes.';
      }

      selectedUserIds.add(member.userId);
      continue;
    }

    const normalizedName = member.name.trim().toLocaleLowerCase('pt-BR');
    if (!normalizedName) {
      continue;
    }

    if (selectedNames.has(normalizedName)) {
      return 'Os médicos auxiliares devem ser diferentes.';
    }

    selectedNames.add(normalizedName);
  }

  return '';
}

export function toPacientePayload(data: PacienteFormData): PacientePayload {
  const cpf = normalizeCpfForPayload(data.cpf);
  const telefone = getLocalBrazilPhoneDigits(data.telefone)
    ? normalizePhoneForPayload(data.telefone)
    : '';
  const procedimentos = getPacienteProcedimentosFromForm(data);
  const firstProcedimento = procedimentos[0];

  return {
    ...(data.tipoCirurgia !== undefined ? { tipoCirurgia: data.tipoCirurgia } : {}),
    data: data.data && isValidBirthDate(data.data) ? toApiDate(data.data) : null,
    dataAtendimento: data.dataAtendimento && isValidDate(data.dataAtendimento)
      ? toApiDate(data.dataAtendimento)
      : null,
    nomePaciente: data.nomePaciente.trim(),
    diagnostico: data.diagnostico.trim(),
    tratamentoMedico: data.tratamentoMedico.trim(),
    cpf,
    email: data.email.trim(),
    telefone,
    emailContato: data.emailContato.trim(),
    fotoPerfil: data.fotoPerfil || null,
    dataNascimento: isValidBirthDate(data.dataNascimento) ? toApiDate(data.dataNascimento) : DEFAULT_PATIENT_BIRTH_DATE,
    hospitalId: data.hospitalId,
    hospital: data.hospital.trim(),
    medicoUserId: data.medicoUserId,
    medico: data.medico.trim(),
    medicoAuxiliar1UserId: data.medicoAuxiliar1UserId,
    medicoAuxiliar1: data.medicoAuxiliar1.trim(),
    medicoAuxiliar2UserId: data.medicoAuxiliar2UserId,
    medicoAuxiliar2: data.medicoAuxiliar2.trim(),
    convenioId: data.convenioId,
    convenio: data.convenio.trim(),
    opmeFornecedorId: data.opmeFornecedorId,
    opmeFornecedor: data.opmeFornecedor.trim(),
    cbhpmCodigo: firstProcedimento?.cbhpmCodigo || '',
    cbhpmPorte: firstProcedimento?.cbhpmPorte || '',
    procedimento: firstProcedimento?.procedimento || '',
    procedimentos,
    autorizacao: data.autorizacao.trim(),
    pagamento: data.pagamento.trim(),
    repasseGlosa: data.repasseGlosa.trim(),
    statusPago: data.statusPago,
    dataPagamento: data.statusPago && data.dataPagamento && isValidBirthDate(data.dataPagamento)
      ? toApiDate(data.dataPagamento)
      : null,
    // #515: sempre enviadas — a API substitui as três no update.
    dataGlosa: toOptionalApiDate(data.dataGlosa),
    prazoRecursoGlosa: toOptionalApiDate(data.prazoRecursoGlosa),
    dataEnvioRecursoGlosa: toOptionalApiDate(data.dataEnvioRecursoGlosa),
    // #517: id da lista ou texto novo (cadastrado pela API); vazio limpa o motivo.
    motivoGlosaId: data.motivoGlosa.trim() ? data.motivoGlosaId : null,
    motivoGlosa: data.motivoGlosa.trim() || null,
    ativo: data.ativo,
  };
}
