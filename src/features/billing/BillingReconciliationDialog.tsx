import { useState, type ChangeEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Download, FileUp, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { Modal } from '../../shared/components/Modal';
import { AlertMessage, Button, IconButton } from '../../shared/components/ui';
import { formatCurrency, getErrorMessage } from '../../shared/utils/formatters';
import { pluralize } from '../../shared/utils/pluralize';
import {
  confirmConciliacao,
  previewConciliacao,
  type Conciliacao,
  type ConciliacaoSituacao,
} from '../../services';
import './billing-reconciliation.css';

// #518: rótulo e tom de cada situação devolvida pela API; tom segue os selos de status do sistema.
const SITUACOES: Record<ConciliacaoSituacao, { label: string; tone: 'ok' | 'warning' | 'inactive' | 'active' }> = {
  pago: { label: 'Pago', tone: 'ok' },
  'pago-com-glosa': { label: 'Pago com glosa', tone: 'warning' },
  'glosa-total': { label: 'Glosa total', tone: 'warning' },
  'ja-conciliado': { label: 'Já conciliado', tone: 'active' },
  'sem-correspondencia': { label: 'Sem correspondência', tone: 'inactive' },
  ambiguo: { label: 'Ambíguo', tone: 'inactive' },
  duplicado: { label: 'Duplicado', tone: 'inactive' },
  invalido: { label: 'Inválido', tone: 'inactive' },
};

export const CONCILIACAO_TEMPLATE =
  'guia;paciente;data_atendimento;valor_informado;valor_pago;valor_glosa;motivo_glosa;data_pagamento\n'
  + '123456;Nome do paciente;05/11/2026;1000,00;800,00;200,00;Documentação incompleta;20/11/2026\n';

function formatDay(value: string | null) {
  if (!value) return '—';
  const [year, month, day] = value.slice(0, 10).split('-');
  return day && month && year ? `${day}/${month}/${year}` : value;
}

function downloadTemplate() {
  const url = URL.createObjectURL(new Blob([String.fromCharCode(0xfeff), CONCILIACAO_TEMPLATE], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'modelo-demonstrativo.csv';
  link.click();
  URL.revokeObjectURL(url);
}

export function BillingReconciliationDialog({ token, onClose }: { token: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Conciliacao | null>(null);
  const [result, setResult] = useState<Conciliacao | null>(null);

  const previewMutation = useMutation({
    mutationFn: (selected: File) => previewConciliacao(token, selected),
    onSuccess: setPreview,
  });
  const confirmMutation = useMutation({
    mutationFn: (selected: File) => confirmConciliacao(token, selected),
    onSuccess: async (data) => {
      setResult(data);
      setPreview(data);
      await queryClient.invalidateQueries({ queryKey: ['billingRecords'] });
    },
  });

  const selectFile = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0] ?? null;
    setFile(selected);
    setPreview(null);
    setResult(null);
    previewMutation.reset();
    confirmMutation.reset();
    if (selected) previewMutation.mutate(selected);
  };

  const error = previewMutation.error ?? confirmMutation.error;
  const resumo = preview?.resumo;
  const busy = previewMutation.isPending || confirmMutation.isPending;

  return createPortal(
    <Modal titleId="billing-reconciliation-title" descriptionId="billing-reconciliation-description" className="billing-reconciliation-modal" onClose={onClose}>
      <div className="billing-reconciliation-header" data-tour="reconciliation-intro">
        <div className="panel-title">
          <h2 id="billing-reconciliation-title">Importar demonstrativo do convênio</h2>
          <IconButton label="Fechar importação do demonstrativo" title="Fechar" onClick={onClose}><X size={18} /></IconButton>
        </div>
        <p id="billing-reconciliation-description" className="billing-reconciliation-intro">
          Envie o XML TISS ou uma planilha CSV. Primeiro mostramos a prévia; nada é alterado até você confirmar a baixa.
        </p>
      </div>
      <div className="billing-reconciliation-body">
        <div className="billing-reconciliation-picker" data-tour="reconciliation-picker">
          <label className="billing-reconciliation-file">
            <FileUp size={18} aria-hidden="true" />
            <span>{file ? file.name : 'Escolher arquivo (.xml ou .csv)'}</span>
            <input type="file" accept=".xml,.csv,text/xml,text/csv" aria-label="Arquivo do demonstrativo" onChange={selectFile} disabled={busy} />
          </label>
          <Button onClick={downloadTemplate}><Download size={16} aria-hidden="true" /> Baixar modelo CSV</Button>
        </div>

        {previewMutation.isPending && <p role="status">Lendo o demonstrativo…</p>}
        {error && <AlertMessage type="error">{getErrorMessage(error)}</AlertMessage>}
        {result && (
          <AlertMessage type="success">
            {result.aplicados
              ? `${pluralize(result.aplicados, 'atendimento baixado', 'atendimentos baixados')} com sucesso.`
              : 'Nenhum atendimento precisou de baixa.'}
          </AlertMessage>
        )}

        {preview && resumo && (
          <>
            <dl className="billing-reconciliation-summary" aria-label="Resumo da conciliação">
              <div><dt>Linhas no arquivo</dt><dd>{resumo.itens}</dd></div>
              <div data-tone="good"><dt>A baixar</dt><dd>{resumo.aBaixar}</dd></div>
              <div><dt>Já conciliados</dt><dd>{resumo.jaConciliados}</dd></div>
              <div data-tone={resumo.semCorrespondencia + resumo.pendentes ? 'warning' : undefined}>
                <dt>Para revisar</dt><dd>{resumo.semCorrespondencia + resumo.pendentes}</dd>
              </div>
              <div><dt>Valor pago</dt><dd>{formatCurrency(resumo.valorPago)}</dd></div>
              <div><dt>Valor glosado</dt><dd>{formatCurrency(resumo.valorGlosa)}</dd></div>
            </dl>
            {/* Área com rolagem precisa receber foco pelo teclado (axe: scrollable-region-focusable). */}
            {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
            <div className="billing-reconciliation-table-wrap" role="region" aria-label="Itens do demonstrativo" tabIndex={0}>
              <table className="billing-reconciliation-table">
                <caption className="sr-only">Itens do demonstrativo ({preview.formato})</caption>
                <thead>
                  <tr><th scope="col">Linha</th><th scope="col">Guia</th><th scope="col">Paciente</th><th scope="col">Atendimento</th><th scope="col">Pago</th><th scope="col">Glosa</th><th scope="col">Situação</th></tr>
                </thead>
                <tbody>
                  {preview.itens.map((item) => {
                    const situacao = SITUACOES[item.situacao] ?? { label: item.situacao, tone: 'inactive' as const };
                    return (
                      <tr key={item.linha}>
                        <td data-label="Linha">{item.linha}</td>
                        <td data-label="Guia">{item.guia ?? '—'}</td>
                        <td data-label="Paciente">{item.pacienteNome ?? item.nomeArquivo ?? '—'}</td>
                        <td data-label="Atendimento">{formatDay(item.dataAtendimento)}</td>
                        <td data-label="Pago">{formatCurrency(item.valorPago)}</td>
                        <td data-label="Glosa">{formatCurrency(item.valorGlosa)}{item.motivoGlosa ? <small>{item.motivoGlosa}</small> : null}</td>
                        <td data-label="Situação">
                          <span className={`status-pill ${situacao.tone}`}>{situacao.label}</span>
                          {item.mensagem && <small>{item.mensagem}</small>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
      <div className="billing-reconciliation-actions">
        <Button onClick={onClose}>{result ? 'Fechar' : 'Cancelar'}</Button>
        {preview && !result && (
          <Button variant="primary" disabled={!file || busy || !resumo?.aBaixar} onClick={() => file && confirmMutation.mutate(file)}>
            {confirmMutation.isPending ? 'Baixando…' : `Confirmar baixa de ${pluralize(resumo?.aBaixar ?? 0, 'atendimento', 'atendimentos')}`}
          </Button>
        )}
      </div>
    </Modal>, document.body,
  );
}
