import type { TipoCirurgia } from '../shared/surgeryType';
import type { MotivoDeclinio, StatusCirurgia } from '../shared/surgeryStatus';

export type PacienteProcedimento = {
  id?: number;
  cbhpmCodigo?: string | null;
  cbhpmPorte?: string | null;
  procedimento: string;
  valorReferencia?: number | null;
  ordem?: number | null;
};

export type PacienteArquivo = {
  id: number;
  nomeOriginal: string;
  contentType: string;
  tamanhoBytes: number;
  url: string;
  dataUpload: string;
};

export type PacienteFaturamento = {
  id: number;
  pacienteId: number;
  honorariosCirurgiao?: number | null;
  honorariosAuxiliares?: number | null;
  honorariosAnestesista?: number | null;
  anestesistaFaturadoSeparado: boolean;
  anestesista?: string | null;
  codigoTussCbhpmAmb?: string | null;
  porteCirurgicoAnestesico?: string | null;
  guiaAutorizacaoConvenio?: string | null;
  guiaInternacaoOuSadt?: string | null;
  opmeMateriaisEspeciais?: string | null;
  tissXmlStatus?: string | null;
  valorGlosa?: number | null;
  glosaStatus?: string | null;
  recursoGlosa?: string | null;
  /** #515: datas no formato yyyy-MM-dd. */
  dataGlosa?: string | null;
  prazoRecursoGlosa?: string | null;
  dataEnvioRecursoGlosa?: string | null;
  /** #517: motivo da glosa (lista da clínica). */
  motivoGlosaId?: number | null;
  motivoGlosa?: string | null;
  conferenciaPagamentoRealizada: boolean;
  dataPagamento?: string | null;
  repasseMedico?: number | null;
  repasseMedicoObservacao?: string | null;
  tipoFaturamentoParticular?: string | null;
  reciboNotaContrato?: string | null;
  observacoes?: string | null;
  dataCadastro: string;
  dataAtualizacao?: string | null;
  competenciaInicio?: string | null;
  competenciaFinal?: string | null;
};

export type Paciente = {
  id: number;
  tipoCirurgia?: TipoCirurgia | null;
  statusCirurgia?: StatusCirurgia | null;
  /** Paciente desistiu: com a data (e sem consolidação) o status é Declinada. */
  dataDeclinio?: string | null;
  motivoDeclinio?: MotivoDeclinio | null;
  /** Só com o motivo "Outro" (até 500 caracteres). */
  descricaoMotivoDeclinio?: string | null;
  userId: number;
  data?: string | null;
  dataAtendimento?: string | null;
  dataCadastro?: string | null;
  dataCriacao?: string | null;
  dataAtualizacao?: string | null;
  dataAlteracao?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  modifiedAt?: string | null;
  nomePaciente: string;
  diagnostico?: string | null;
  tratamentoMedico?: string | null;
  hospitalId?: number | null;
  hospital?: string | null;
  medicoUserId?: number | null;
  medico?: string | null;
  medicoAuxiliar1UserId?: number | null;
  medicoAuxiliar1?: string | null;
  medicoAuxiliar2UserId?: number | null;
  medicoAuxiliar2?: string | null;
  convenioId?: number | null;
  convenio?: string | null;
  opmeFornecedorId?: number | null;
  opmeFornecedor?: string | null;
  cbhpmCodigo?: string | null;
  cbhpmPorte?: string | null;
  procedimento?: string | null;
  procedimentos?: PacienteProcedimento[];
  autorizacao?: string | null;
  pagamento?: string | null;
  repasseGlosa?: string | null;
  statusPago: boolean;
  cpf?: string | null;
  email: string;
  telefone: string;
  /** E-mail de contato (opcional, só informativo; não é login). */
  emailContato?: string | null;
  fotoPerfil?: string | null;
  dataNascimento?: string | null;
  ativo: boolean;
  // Cadastro inativado (DELETE na API). `ativo` acima e o login do usuario paciente.
  inativado?: boolean;
  inativadoEm?: string | null;
  arquivosCount: number;
  observacoesNaoLidasCount?: number;
  faturamento?: PacienteFaturamento | null;
  arquivos: PacienteArquivo[];
};

export type PacienteFormData = {
  tipoCirurgia?: TipoCirurgia;
  data: string | null;
  dataAtendimento: string | null;
  // Valor carregado do cadastro: data legada fora da faixa só é aceita se não for alterada.
  dataAtendimentoOriginal?: string | null;
  // Declínio carregado do cadastro (só leitura no formulário; muda pelas ações "Paciente desistiu"/"Desfazer").
  dataDeclinio?: string | null;
  motivoDeclinio?: MotivoDeclinio | null;
  /** Só com o motivo "Outro" (até 500 caracteres). */
  descricaoMotivoDeclinio?: string | null;
  nomePaciente: string;
  diagnostico: string;
  tratamentoMedico: string;
  cpf: string;
  email: string;
  telefone: string;
  emailContato: string;
  fotoPerfil?: string | null;
  dataNascimento: string;
  hospitalId: number | null;
  hospital: string;
  medicoUserId: number | null;
  medico: string;
  medicoAuxiliar1UserId: number | null;
  medicoAuxiliar1: string;
  medicoAuxiliar2UserId: number | null;
  medicoAuxiliar2: string;
  convenioId: number | null;
  convenio: string;
  opmeFornecedorId: number | null;
  opmeFornecedor: string;
  cbhpmCodigo: string;
  cbhpmPorte: string;
  procedimento: string;
  procedimentos: PacienteProcedimento[];
  autorizacao: string;
  pagamento: string;
  repasseGlosa: string;
  statusPago: boolean;
  dataPagamento: string;
  /** #515: dd/MM/yyyy no formulário; prazo vazio é calculado pela API (glosa + dias do convênio). */
  dataGlosa: string;
  prazoRecursoGlosa: string;
  dataEnvioRecursoGlosa: string;
  /** #517: id quando escolhido da lista; texto novo é cadastrado pela API ao salvar. */
  motivoGlosaId: number | null;
  motivoGlosa: string;
  ativo: boolean;
  novaObservacao: string;
};

type PacienteDateField = 'dataPagamento' | 'dataGlosa' | 'prazoRecursoGlosa' | 'dataEnvioRecursoGlosa';

export type PacientePayload = Omit<PacienteFormData, 'novaObservacao' | 'motivoGlosa' | PacienteDateField>
  & Record<PacienteDateField, string | null> & { motivoGlosa: string | null;
    /** Arquivos que serão anexados logo após salvar: a API recusa antes de gravar se a clínica exige documento. */
    arquivosPendentes?: number };

export type PacienteObservacao = {
  id: number;
  pacienteId: number;
  observacaoPaiId?: number | null;
  texto: string;
  dataCadastro: string;
  dataLeitura?: string | null;
  autorUserId: number;
  autorNome: string;
  autorPerfilId: number;
  autorPerfilNome: string;
  destinatarioUserId: number;
  destinatarioNome: string;
  destinatarioPerfilId: number;
  destinatarioPerfilNome: string;
  nomePaciente: string;
  medicoUserId?: number | null;
  medico?: string | null;
  medicoAuxiliar1UserId?: number | null;
  medicoAuxiliar1?: string | null;
  medicoAuxiliar2UserId?: number | null;
  medicoAuxiliar2?: string | null;
  foiLida: boolean;
  enviadaPorMim: boolean;
};

export type CreatePacienteObservacaoPayload = {
  texto: string;
  observacaoPaiId?: number | null;
};
