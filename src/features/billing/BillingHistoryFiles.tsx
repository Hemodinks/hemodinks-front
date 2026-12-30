import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileText, Trash2, Upload } from 'lucide-react';
import { IconButton } from '../../shared/components/ui';
import { useConfirmationDialog } from '../../shared/components/ConfirmationDialog';
import { deleteBillingHistoryFile, downloadBillingHistoryFile, getBillingHistoryFiles, uploadBillingHistoryFile } from '../../services';
import { sessionEpoch } from '../../services/sessionEpoch';
import { downloadBlob } from '../../shared/utils/downloadFile';

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Arquivos anexados aos meses do histórico: lista, envio, download e exclusão (com confirmação no Modal do sistema, #311).
export function useBillingHistoryFiles(token: string) {
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const [busyFileKey, setBusyFileKey] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const filesQuery = useQuery({
    queryKey: ['billingHistoryFiles', token],
    queryFn: () => getBillingHistoryFiles(token),
    staleTime: 30 * 1000,
  });
  const historyFiles = Array.isArray(filesQuery.data) ? filesQuery.data : [];

  const upload = async (year: number, month: number, selectedFiles: FileList | null) => {
    if (!selectedFiles?.length) return;
    const key = `${year}-${month}`;
    setBusyFileKey(key);
    setMessage(null);
    try {
      for (const file of Array.from(selectedFiles)) {
        await uploadBillingHistoryFile(token, year, month, file);
      }
      await filesQuery.refetch();
      setMessage({ type: 'success', text: `${selectedFiles.length} arquivo(s) anexado(s) com sucesso.` });
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Não foi possível anexar o arquivo.' });
    } finally {
      setBusyFileKey(null);
    }
  };

  const download = async (fileId: number, fileName: string) => {
    const epoch = sessionEpoch();
    const isCurrent = () => mounted.current && epoch === sessionEpoch();
    setBusyFileKey(`download-${fileId}`);
    setMessage(null);
    try {
      const blob = await downloadBillingHistoryFile(token, fileId);
      if (isCurrent()) downloadBlob(blob, fileName);
    } catch (error) {
      if (isCurrent()) setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Não foi possível baixar o arquivo.' });
    } finally {
      if (mounted.current) setBusyFileKey(null);
    }
  };

  const deleteFile = async (fileId: number) => {
    setBusyFileKey(`delete-${fileId}`);
    setMessage(null);
    try {
      await deleteBillingHistoryFile(token, fileId);
      await filesQuery.refetch();
      setMessage({ type: 'success', text: 'Arquivo excluído com sucesso.' });
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Não foi possível excluir o arquivo.' });
    } finally {
      setBusyFileKey(null);
    }
  };

  const { confirmAction, confirmationDialog } = useConfirmationDialog();
  const remove = (fileId: number, fileName: string) => confirmAction({
    tone: 'delete',
    title: 'Excluir arquivo?',
    message: `Deseja excluir "${fileName}" do histórico? Esta ação não poderá ser desfeita.`,
    confirmLabel: 'Excluir',
    cancelLabel: 'Cancelar',
    onConfirm: () => deleteFile(fileId),
  });

  return { historyFiles, error: filesQuery.error, message, busyFileKey, upload, download, remove, confirmationDialog };
}

export function BillingHistoryMonthFiles({ files, year, month, monthName, canManageFiles }: {
  files: ReturnType<typeof useBillingHistoryFiles>;
  year: number;
  month: number;
  monthName: string;
  canManageFiles: boolean;
}) {
  const monthKey = `${year}-${month}`;
  const { busyFileKey } = files;
  const monthFiles = files.historyFiles.filter((file) => file.ano === year && file.mes === month);
  return (
    <div className="billing-history-files">
      <div className="billing-history-files-heading">
        <div><strong>Arquivos do mês</strong><small>Documentos vinculados a {monthName.toLocaleLowerCase('pt-BR')} de {year}.</small></div>
        {canManageFiles && (
          <label className={`billing-history-upload ${busyFileKey === monthKey ? 'is-busy' : ''}`}>
            <Upload size={16} />
            <span>{busyFileKey === monthKey ? 'Enviando...' : 'Anexar arquivos'}</span>
            <input
              type="file"
              multiple
              disabled={busyFileKey !== null}
              aria-label={`Anexar arquivos em ${monthName} de ${year}`}
              onChange={(event) => {
                void files.upload(year, month, event.currentTarget.files);
                event.currentTarget.value = '';
              }}
            />
          </label>
        )}
      </div>
      {monthFiles.length === 0 ? (
        <p className="billing-history-files-empty">Nenhum arquivo anexado neste mês.</p>
      ) : (
        <ul className="billing-history-file-list">
          {monthFiles.map((file) => (
            <li key={file.id}>
              <span><FileText size={17} /><span><strong>{file.nomeOriginal}</strong><small>{formatFileSize(file.tamanhoBytes)} · {new Date(file.dataUpload).toLocaleString('pt-BR')}</small></span></span>
              <span className="billing-history-file-actions">
                <IconButton label={`Baixar ${file.nomeOriginal}`} disabled={busyFileKey !== null} onClick={() => void files.download(file.id, file.nomeOriginal)}><Download size={17} /></IconButton>
                {canManageFiles && <IconButton label={`Excluir ${file.nomeOriginal}`} disabled={busyFileKey !== null} onClick={() => files.remove(file.id, file.nomeOriginal)}><Trash2 size={17} /></IconButton>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
