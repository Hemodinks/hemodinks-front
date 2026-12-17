import { useState, type ChangeEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Download, FileUp, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { Modal } from '../../shared/components/Modal';
import { AlertMessage, Button, IconButton } from '../../shared/components/ui';
import { getErrorMessage } from '../../shared/utils/formatters';
import { pluralize } from '../../shared/utils/pluralize';
import {
  confirmImportacaoPacientes,
  previewImportacaoPacientes,
  type ImportacaoPacientes,
  type ImportacaoPacientesSituacao,
} from '../../services';
import './styles/patient-import.css';
import { trackUsage } from '../usage/usageTracker';

// #544: rótulo e tom de cada situação devolvida pela API; tom segue os selos de status do sistema.
const SITUACOES: Record<ImportacaoPacientesSituacao, { label: string; tone: 'ok' | 'warning' | 'inactive' | 'active' }> = {
  valido: { label: 'Pronto para importar', tone: 'active' },
  importado: { label: 'Importado', tone: 'ok' },
  'ja-cadastrado': { label: 'Já cadastrado', tone: 'inactive' },
  'possivel-duplicado': { label: 'Possível duplicado', tone: 'warning' },
  'repetido-no-arquivo': { label: 'Repetido no arquivo', tone: 'inactive' },
  invalido: { label: 'Com erro', tone: 'warning' },
};

export const IMPORTACAO_TEMPLATE =
  'nome;cpf;data_nascimento;telefone;email_contato;convenio;hospital;medico\n'
  + 'Nome do paciente;;10/03/1980;(11) 98888-7777;paciente@exemplo.com;;;\n';

function downloadTemplate() {
  const url = URL.createObjectURL(new Blob([String.fromCharCode(0xfeff), IMPORTACAO_TEMPLATE], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'modelo-pacientes.csv';
  link.click();
  URL.revokeObjectURL(url);
}

export function PatientImportDialog({ token, onImported, onClose }: { token: string; onImported: () => void; onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportacaoPacientes | null>(null);
  const [onlyProblems, setOnlyProblems] = useState(false);

  const previewMutation = useMutation({
    mutationFn: (selected: File) => previewImportacaoPacientes(token, selected),
    onSuccess: setPreview,
  });
  const confirmMutation = useMutation({
    mutationFn: (selected: File) => confirmImportacaoPacientes(token, selected),
    onSuccess: (data) => {
      setPreview(data);
      if (data.importados > 0) {
        trackUsage('acao:importar-pacientes');
        onImported();
      }
    },
  });

  const selectFile = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0] ?? null;
    // Permite escolher de novo o mesmo arquivo depois de corrigi-lo.
    event.target.value = '';
    if (!selected) return;
    setFile(selected);
    setPreview(null);
    setOnlyProblems(false);
    confirmMutation.reset();
    previewMutation.mutate(selected);
  };

  const error = previewMutation.error ?? confirmMutation.error;
  const busy = previewMutation.isPending || confirmMutation.isPending;
  const resumo = preview?.resumo;
  const done = preview?.confirmada ?? false;
  const refused = resumo ? resumo.duplicadas + resumo.invalidas : 0;
  const rows = preview?.itens.filter((item) => !onlyProblems || item.mensagem) ?? [];
  const withMessage = preview?.itens.filter((item) => item.mensagem).length ?? 0;

  return createPortal(
    <Modal titleId="patient-import-title" descriptionId="patient-import-description" className="patient-import-modal" backdropClassName="patient-import-backdrop" onClose={onClose}>
      <div className="patient-import-header" data-tour="patient-import-intro">
        <div className="panel-title">
          <h2 id="patient-import-title">Importar pacientes</h2>
          <IconButton label="Fechar importação de pacientes" title="Fechar" onClick={onClose}><X size={18} /></IconButton>
        </div>
        <p id="patient-import-description" className="patient-import-intro">
          Envie uma planilha Excel (.xlsx) ou CSV com até 200 pacientes. Só o nome é obrigatório. Primeiro mostramos a prévia;
          nada é gravado até você confirmar, e nenhum convite é enviado aos pacientes.
        </p>
      </div>
      <div className="patient-import-body">
        <div className="patient-import-picker" data-tour="patient-import-picker">
          <label className="patient-import-file">
            <FileUp size={18} aria-hidden="true" />
            <span>{file ? file.name : 'Escolher planilha (.xlsx ou .csv)'}</span>
            <input type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              aria-label="Planilha de pacientes" onChange={selectFile} disabled={busy} />
          </label>
          <Button onClick={downloadTemplate}><Download size={16} aria-hidden="true" /> Baixar modelo</Button>
        </div>
        {!preview && !busy && !error && (
          <ul className="patient-import-rules" data-tour="patient-import-rules">
            <li>Convênio, hospital e médico precisam já estar cadastrados na clínica, com o mesmo nome.</li>
            <li>Data de nascimento, telefone e e-mail são opcionais. Se o valor estiver errado, o paciente entra com o campo em branco.</li>
            <li>CPF já cadastrado não é importado de novo.</li>
            <li>Sem CPF, um nome igual ao de um paciente existente também não é importado.</li>
          </ul>
        )}

        {previewMutation.isPending && <p role="status">Lendo a planilha…</p>}
        {error && <AlertMessage type="error">{getErrorMessage(error)}</AlertMessage>}
        {preview && done && (
          <AlertMessage type={preview.importados ? 'success' : 'error'}>
            {preview.importados
              ? `${pluralize(preview.importados, 'paciente importado', 'pacientes importados')} com sucesso.`
              : 'Nenhum paciente foi importado.'}
            {refused > 0 && ` ${refused === 1 ? '1 linha ficou' : `${refused} linhas ficaram`} de fora; os motivos estão abaixo e nas suas notificações.`}
          </AlertMessage>
        )}

        {preview && resumo && (
          <>
            <dl className="patient-import-summary" aria-label="Resumo da importação">
              <div><dt>Linhas na planilha</dt><dd>{resumo.linhas}</dd></div>
              <div data-tone="good"><dt>{done ? 'Importados' : 'Prontos para importar'}</dt><dd>{done ? preview.importados : resumo.validas}</dd></div>
              <div data-tone={resumo.duplicadas ? 'warning' : undefined}><dt>Duplicados</dt><dd>{resumo.duplicadas}</dd></div>
              <div data-tone={resumo.invalidas ? 'warning' : undefined}><dt>Com erro</dt><dd>{resumo.invalidas}</dd></div>
            </dl>
            {withMessage > 0 && withMessage < resumo.linhas && (
              <label className="patient-import-only">
                <input type="checkbox" checked={onlyProblems} onChange={(event) => setOnlyProblems(event.target.checked)} />
                Mostrar só as linhas com aviso ou que ficam de fora
              </label>
            )}
            {/* Área com rolagem precisa receber foco pelo teclado (axe: scrollable-region-focusable). */}
            {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
            <div className="patient-import-table-wrap" role="region" aria-label="Linhas da planilha" tabIndex={0}>
              <table className="patient-import-table">
                <caption className="sr-only">Linhas da planilha</caption>
                <thead><tr><th scope="col">Linha</th><th scope="col">Paciente</th><th scope="col">Situação</th></tr></thead>
                <tbody>
                  {rows.map((item) => {
                    const situacao = SITUACOES[item.situacao] ?? { label: item.situacao, tone: 'inactive' as const };
                    return (
                      <tr key={item.linha}>
                        <td data-label="Linha">{item.linha}</td>
                        <td data-label="Paciente">{item.nome || '—'}</td>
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
      <div className="patient-import-actions">
        <Button onClick={onClose}>{done ? 'Fechar' : 'Cancelar'}</Button>
        {preview && !done && (
          <Button variant="primary" disabled={!file || busy || !resumo?.validas} onClick={() => file && confirmMutation.mutate(file)}>
            {confirmMutation.isPending ? 'Importando…' : `Importar ${pluralize(resumo?.validas ?? 0, 'paciente', 'pacientes')}`}
          </Button>
        )}
      </div>
    </Modal>, document.body,
  );
}
