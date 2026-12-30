import { describe, expect, it } from 'vitest';
import { basePaciente } from '../../test/appTestData';
import type { Paciente } from '../../types';
import { emptyPacienteForm, getPacienteFormData } from './patientUtils';
import { buildRepeatSurgery, hasUnsavedPatientChanges, type RepeatSurgeryLookups } from './repeatSurgery';

const origem: Paciente = { ...basePaciente, tipoCirurgia: 'Urgencia', nomePaciente: 'Maria Origem', cpf: '11144477735', telefone: '+5581998888888',
  email: 'maria@example.invalid', emailContato: 'contato@example.invalid', fotoPerfil: 'foto.png', diagnostico: 'Diagnóstico privado',
  tratamentoMedico: 'Tratamento privado', autorizacao: 'AUT-9', pagamento: 'R$ 900,00', repasseGlosa: 'R$ 50,00', statusPago: true,
  data: '2026-06-01T00:00:00Z', dataAtendimento: '2026-06-02T00:00:00Z', dataNascimento: '1992-05-10T00:00:00Z',
  medicoUserId: 1, medico: 'Dra. Ana', medicoAuxiliar1UserId: 2, medicoAuxiliar1: 'Dr. Bruno', medicoAuxiliar2UserId: null, medicoAuxiliar2: null,
  hospitalId: 3, hospital: 'Hospital Um', convenioId: 4, convenio: 'Convênio Um', opmeFornecedorId: 5, opmeFornecedor: 'Fornecedor Um',
  procedimentos: [{ cbhpmCodigo: '10101012', cbhpmPorte: '2B', procedimento: 'Consulta', valorReferencia: 120 }] };
const lookups: RepeatSurgeryLookups = {
  medicalUsers: [{ id: 1, nome: 'Dra. Ana', email: '' }, { id: 2, nome: 'Dr. Bruno', email: '' }],
  hospitais: [{ id: 3, nome: 'Hospital Um' }],
  convenios: [{ idConvenio: 4, descricaoConvenio: 'Convênio Um' }],
  opmeFornecedores: [{ idFornecedor: 5, fornecedor: 'Fornecedor Um' }],
} as RepeatSurgeryLookups;

describe('repetir cirurgia', () => {
  it('copia só a cirurgia; nada pessoal, datas, autorização ou financeiro', () => {
    const { data, notCopied } = buildRepeatSurgery(origem, lookups);

    expect(notCopied).toEqual([]);
    expect(data).toEqual({ ...emptyPacienteForm, tipoCirurgia: 'Urgencia', medicoUserId: 1, medico: 'Dra. Ana', medicoAuxiliar1UserId: 2,
      medicoAuxiliar1: 'Dr. Bruno', hospitalId: 3, hospital: 'Hospital Um', convenioId: 4, convenio: 'Convênio Um', opmeFornecedorId: 5,
      opmeFornecedor: 'Fornecedor Um', cbhpmCodigo: '10101012', cbhpmPorte: '2B', procedimento: 'Consulta', procedimentos: origem.procedimentos });
  });

  it('avisa e não copia quem não está mais disponível', () => {
    const { data, notCopied } = buildRepeatSurgery(origem, { medicalUsers: [lookups.medicalUsers[1]!], hospitais: [], convenios: [], opmeFornecedores: [] });

    expect(notCopied).toEqual(['cirurgião Dra. Ana', 'hospital Hospital Um', 'convênio Convênio Um', 'fornecedor de OPME Fornecedor Um']);
    expect(data).toMatchObject({ medicoUserId: null, medico: '', hospitalId: null, hospital: '', convenioId: null, convenio: '',
      opmeFornecedorId: null, opmeFornecedor: '', medicoAuxiliar1UserId: 2 });
  });

  it('cadastro antigo sem id é localizado pelo nome', () => {
    const { data, notCopied } = buildRepeatSurgery({ ...origem, medicoUserId: null, hospitalId: null, convenioId: null, opmeFornecedorId: null }, lookups);

    expect(notCopied).toEqual([]);
    expect(data).toMatchObject({ medicoUserId: 1, hospitalId: 3, convenioId: 4, opmeFornecedorId: 5 });
  });

  it('a glosa calculada pela tela não conta como alteração da ficha', () => {
    const data = getPacienteFormData(origem);
    expect(hasUnsavedPatientChanges(origem, { ...data, repasseGlosa: 'R$ 1,00' })).toBe(false);
    expect(hasUnsavedPatientChanges(origem, { ...data, nomePaciente: 'Outro nome' })).toBe(true);
  });
});
