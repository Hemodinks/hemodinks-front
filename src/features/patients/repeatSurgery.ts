import type { Convenio, Hospital, MedicalUserOption, OpmeFornecedor, Paciente, PacienteFormData } from '../../types';
import { findConvenioByDescription, findHospitalByName, findMedicalUserByName, findOpmeFornecedorByName } from '../../shared/utils/formatters';
import { emptyPacienteForm, getPacienteFormData, getPacienteProcedimentosFromPaciente, withPrimaryProcedimento } from './patientUtils';

export type RepeatSurgeryLookups = {
  medicalUsers: MedicalUserOption[];
  hospitais: Hospital[];
  convenios: Convenio[];
  opmeFornecedores: OpmeFornecedor[];
};

export type RepeatSurgery = {
  data: PacienteFormData;
  /** O que a cirurgia de origem tinha e não está mais disponível (inativo ou removido): não é copiado, só avisado. */
  notCopied: string[];
};

// #460: parte do formulário vazio e copia só a cirurgia. Nome, contato, datas, diagnóstico, autorização, pagamento,
// glosa, observações e arquivos do paciente de origem nunca entram aqui.
export function buildRepeatSurgery(paciente: Paciente, lookups: RepeatSurgeryLookups): RepeatSurgery {
  const notCopied: string[] = [];
  const copy = <T,>(label: string, name: string | null | undefined, found: T | undefined) => {
    if (!found && name?.trim()) notCopied.push(`${label} ${name.trim()}`);
    return found;
  };
  const medico = (label: string, id: number | null | undefined, name: string | null | undefined) => copy(label, name,
    id != null ? lookups.medicalUsers.find((user) => user.id === id) : findMedicalUserByName(lookups.medicalUsers, name?.trim() ?? ''));

  const cirurgiao = medico('cirurgião', paciente.medicoUserId, paciente.medico);
  const auxiliar1 = medico('médico auxiliar 1', paciente.medicoAuxiliar1UserId, paciente.medicoAuxiliar1);
  const auxiliar2 = medico('médico auxiliar 2', paciente.medicoAuxiliar2UserId, paciente.medicoAuxiliar2);
  const hospital = copy('hospital', paciente.hospital, paciente.hospitalId != null
    ? lookups.hospitais.find((item) => item.id === paciente.hospitalId) : findHospitalByName(lookups.hospitais, paciente.hospital ?? ''));
  const convenio = copy('convênio', paciente.convenio, paciente.convenioId != null
    ? lookups.convenios.find((item) => item.idConvenio === paciente.convenioId) : findConvenioByDescription(lookups.convenios, paciente.convenio ?? ''));
  const opme = copy('fornecedor de OPME', paciente.opmeFornecedor, paciente.opmeFornecedorId != null
    ? lookups.opmeFornecedores.find((item) => item.idFornecedor === paciente.opmeFornecedorId)
    : findOpmeFornecedorByName(lookups.opmeFornecedores, paciente.opmeFornecedor ?? ''));

  return {
    notCopied,
    data: withPrimaryProcedimento({
      ...emptyPacienteForm,
      tipoCirurgia: paciente.tipoCirurgia ?? emptyPacienteForm.tipoCirurgia,
      medicoUserId: cirurgiao?.id ?? null,
      medico: cirurgiao?.nome ?? '',
      medicoAuxiliar1UserId: auxiliar1?.id ?? null,
      medicoAuxiliar1: auxiliar1?.nome ?? '',
      medicoAuxiliar2UserId: auxiliar2?.id ?? null,
      medicoAuxiliar2: auxiliar2?.nome ?? '',
      hospitalId: hospital?.id ?? null,
      hospital: hospital?.nome ?? '',
      convenioId: convenio?.idConvenio ?? null,
      convenio: convenio?.descricaoConvenio ?? '',
      opmeFornecedorId: opme?.idFornecedor ?? null,
      opmeFornecedor: opme?.fornecedor ?? '',
      procedimentos: getPacienteProcedimentosFromPaciente(paciente),
    }),
  };
}

// Repasse/glosa é calculado pela tela ao abrir a ficha: sozinho não conta como alteração.
export function hasUnsavedPatientChanges(paciente: Paciente, data: PacienteFormData) {
  const comparable = (value: PacienteFormData) => JSON.stringify({ ...value, repasseGlosa: '' });
  return comparable(getPacienteFormData(paciente)) !== comparable(data);
}
