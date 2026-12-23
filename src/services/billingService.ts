import type { BillingHistoryFile, Paciente, PacienteListQuery, PagedResult } from '../types';
import { del, get, getBlob, upload } from './api';
import { buildListQueryParams } from './queryParams';
import type { MotivoDeclinio } from '../shared/surgeryStatus';

export function getFaturamentosMedicos(token: string, query?: PacienteListQuery) {
  return get<PagedResult<Paciente>>('/api/faturamentos-medicos/', token, {
    params: buildListQueryParams(query),
  });
}

export function getBillingHistoryFiles(token: string, ano?: number, mes?: number) {
  return get<BillingHistoryFile[]>('/api/faturamentos-medicos/historico/arquivos', token, {
    params: { ...(ano == null ? {} : { ano }), ...(mes == null ? {} : { mes }) },
  });
}

export function uploadBillingHistoryFile(token: string, ano: number, mes: number, file: File) {
  const body = new FormData();
  body.append('arquivo', file);
  return upload<BillingHistoryFile>(`/api/faturamentos-medicos/historico/${ano}/${mes}/arquivos`, body, token);
}

export function downloadBillingHistoryFile(token: string, fileId: number) {
  return getBlob(`/api/faturamentos-medicos/historico/arquivos/${fileId}/download`, token);
}

export function deleteBillingHistoryFile(token: string, fileId: number) {
  return del<void>(`/api/faturamentos-medicos/historico/arquivos/${fileId}`, token);
}

// #462: indicadores de gestão no recorte do faturamento (clínica ativa; médico/equipe só o próprio escopo).
export type IndicadoresClinica = {
  meses: number;
  inicio: string;
  fim: string;
  cirurgiasConsolidadas: number;
  diasMediosSolicitacaoConsolidacao: number | null;
  amostraSolicitacaoConsolidacao: number;
  diasMediosConsolidacaoRecebimento: number | null;
  amostraConsolidacaoRecebimento: number;
  valorFaturado: number;
  valorGlosado: number;
  taxaGlosa: number | null;
  // #517: quebra por convênio (ausente em respostas antigas).
  convenios?: IndicadorConvenio[];
  // #517 (fase 2): glosa por motivo no período.
  motivosGlosa?: IndicadorMotivoGlosa[];
  // Cirurgias declinadas ("Paciente desistiu") pela data do declínio; taxa = declinadas / (declinadas + consolidadas).
  cirurgiasDeclinadas?: number;
  taxaDesistencia?: number | null;
  motivosDeclinio?: IndicadorMotivoDeclinio[];
};

export type IndicadorMotivoDeclinio = {
  motivo: MotivoDeclinio;
  cirurgias: number;
};

export type IndicadorMotivoGlosa = {
  motivo: string;
  cirurgias: number;
  valorGlosado: number;
  participacao: number;
};

export type IndicadorConvenio = {
  convenioId: number | null;
  convenio: string;
  cirurgias: number;
  valorFaturado: number;
  valorGlosado: number;
  taxaGlosa: number | null;
  diasMediosConsolidacaoRecebimento: number | null;
  amostraConsolidacaoRecebimento: number;
};

// #517: motivos de glosa da clínica (lista inicial + cadastrados ao salvar um paciente com motivo novo).
// #542: justificativaRecurso é o texto em uso na carta de recurso (da clínica ou o padrão do sistema).
export type MotivoGlosa = { id: number; descricao: string; justificativaRecurso?: string; justificativaPersonalizada?: boolean };

export function getMotivosGlosa(token: string) {
  return get<MotivoGlosa[]>('/api/motivos-glosa/', token);
}

export function getIndicadoresClinica(token: string, meses: number) {
  return get<IndicadoresClinica>('/api/faturamentos-medicos/indicadores', token, { params: { meses } });
}

// #516: valores a receber (consolidadas e não pagas) por faixa de dias, convênio e previsão de entrada.
export type AReceberFaixas = {
  quantidade: number;
  valor: number;
  ate30: number;
  de31a60: number;
  de61a90: number;
  acima90: number;
};

export type AReceberConvenio = {
  convenioId: number | null;
  convenio: string;
  faixas: AReceberFaixas;
  prazoMedioDias: number | null;
  amostraPagamentos: number;
  usaMediaClinica: boolean;
};

export type AReceber = {
  dataReferencia: string;
  minimoPagamentos: number;
  prazoMedioClinicaDias: number | null;
  amostraClinica: number;
  total: AReceberFaixas;
  convenios: AReceberConvenio[];
  previsao: {
    atrasado: number;
    proximos30: number;
    de31a60: number;
    de61a90: number;
    depois90: number;
    semPrevisao: number;
  };
};

export function getAReceber(token: string) {
  return get<AReceber>('/api/faturamentos-medicos/a-receber', token);
}

// #518: conciliação pelo demonstrativo do convênio (CSV ou XML TISS). O arquivo é lido pela API em memória e descartado;
// a prévia não grava nada e a confirmação reenvia o mesmo arquivo.
export type ConciliacaoSituacao =
  | 'pago' | 'pago-com-glosa' | 'glosa-total' | 'ja-conciliado' | 'sem-correspondencia' | 'ambiguo' | 'duplicado' | 'invalido';

export type ConciliacaoItem = {
  linha: number;
  guia: string | null;
  nomeArquivo: string | null;
  dataAtendimento: string | null;
  valorInformado: number | null;
  valorPago: number;
  valorGlosa: number;
  motivoGlosa: string | null;
  dataPagamento: string | null;
  pacienteId: number | null;
  pacienteNome: string | null;
  situacao: ConciliacaoSituacao;
  mensagem: string | null;
};

export type Conciliacao = {
  formato: string;
  confirmada: boolean;
  aplicados: number;
  resumo: { itens: number; aBaixar: number; jaConciliados: number; semCorrespondencia: number; pendentes: number; valorPago: number; valorGlosa: number };
  itens: ConciliacaoItem[];
};

function conciliacaoBody(file: File) {
  const body = new FormData();
  body.append('arquivo', file);
  return body;
}

export function previewConciliacao(token: string, file: File) {
  return upload<Conciliacao>('/api/faturamentos-medicos/conciliacao/previa', conciliacaoBody(file), token);
}

export function confirmConciliacao(token: string, file: File) {
  return upload<Conciliacao>('/api/faturamentos-medicos/conciliacao/confirmar', conciliacaoBody(file), token);
}
