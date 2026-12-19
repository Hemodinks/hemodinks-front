import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { deleteConvenioPreco, getCbhpmGeral, getConvenioPrecos, type ConvenioPreco } from '../../services';
import { useConfirmationDialog } from '../../shared/components/ConfirmationDialog';
import { AlertMessage, Button, IconButton, SearchField, ToastMessage } from '../../shared/components/ui';
import { queryKeys } from '../../shared/queryKeys';
import { formatCurrency, getErrorMessage, getTodayPickerValue, toDisplayDate } from '../../shared/utils/formatters';
import { ConvenioPriceModal } from './ConvenioPriceModal';
import type { AuthSession } from '../../types';
import './agreed-value-settings.css';

const PAGE_SIZE = 10;
const onlyDigits = (value: string) => value.replace(/\D/g, '');

function priceStatus(price: ConvenioPreco, today: string) {
  if (price.vigenciaInicio.slice(0, 10) > today) return { label: 'Começa depois', className: 'warning' };
  if (price.vigenciaFinal && price.vigenciaFinal.slice(0, 10) < today) return { label: 'Encerrado', className: 'inactive' };
  return { label: 'Em vigor', className: 'ok' };
}

// Opções → Convênios (#541): preço negociado de cada procedimento, com vigência, no convênio escolhido.
export function ConvenioPricesPanel({ session, convenio, companyName }: { session: AuthSession; convenio: { id: number; name: string }; companyName?: string }) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<ConvenioPreco | 'new' | null>(null);
  const [success, setSuccess] = useState('');
  const { confirmAction, confirmationDialog } = useConfirmationDialog();
  const pricesKey = queryKeys.convenioPrecos(session.token, convenio.id);
  const pricesQuery = useQuery({ queryKey: pricesKey, queryFn: () => getConvenioPrecos(session.token, convenio.id) });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: pricesKey });
    void queryClient.invalidateQueries({ queryKey: queryKeys.pagoXCombinadoRoot(session.token) });
  };
  const deletion = useMutation({
    mutationFn: (id: number) => deleteConvenioPreco(session.token, id),
    onSuccess: () => { setSuccess('Preço excluído.'); refresh(); },
  });

  const today = getTodayPickerValue();
  const digits = onlyDigits(search);
  const active = (pricesQuery.data ?? []).filter((price) => price.ativo);
  const prices = active.filter((price) => !digits || onlyDigits(price.cbhpmCodigo).includes(digits));
  const totalPages = Math.max(1, Math.ceil(prices.length / PAGE_SIZE));
  const visiblePage = Math.min(page, totalPages);
  const visible = prices.slice((visiblePage - 1) * PAGE_SIZE, visiblePage * PAGE_SIZE);
  const codes = [...new Set(visible.map((price) => price.cbhpmCodigo))];
  // A API devolve só o código; o nome vem da CBHPM, uma vez por código.
  const names = useQueries({ queries: codes.map((code) => ({
    queryKey: queryKeys.cbhpmDescricao(session.token, code),
    queryFn: async () => (await getCbhpmGeral(session.token, { codigo: code, page: 1, pageSize: 20 })).items
      .find((item) => onlyDigits(item.codigo) === onlyDigits(code))?.procedimento ?? '',
    staleTime: Infinity,
  })) });
  const nameOf = (code: string) => names[codes.indexOf(code)]?.data ?? '';

  const askDelete = (price: ConvenioPreco) => confirmAction({
    tone: 'delete',
    title: 'Excluir preço?',
    message: `O preço de ${price.cbhpmCodigo} em ${convenio.name} será excluído. As cirurgias deste período ficarão sem preço na comparação.`,
    confirmLabel: 'Excluir',
    cancelLabel: 'Cancelar',
    onConfirm: () => { setSuccess(''); deletion.mutate(price.id); },
  });
  const error = pricesQuery.error ?? deletion.error;

  return <section className="convenio-prices" aria-labelledby="convenio-prices-title" data-tour="options-convenios-prices">
    <div className="convenio-prices-head">
      <div><h6 id="convenio-prices-title">Preços por procedimento</h6><p className="helper-text">Quanto foi combinado e a partir de quando vale.</p></div>
      <Button variant="primary" onClick={() => { setSuccess(''); setEditing('new'); }}><Plus size={17} aria-hidden="true" />Novo preço</Button>
    </div>
    {(active.length > PAGE_SIZE / 2 || search) && <SearchField label="Buscar preço pelo código" inputMode="numeric" value={search}
      onValueChange={(value) => { setSearch(value); setPage(1); }} placeholder="Código CBHPM" />}
    {pricesQuery.isPending && <p className="helper-text" role="status">Carregando preços…</p>}
    {pricesQuery.isSuccess && !visible.length && (digits ? <p className="helper-text" role="status">Nenhum preço encontrado para este código.</p>
      : <p className="options-empty" role="status"><strong>Nenhum preço cadastrado</strong>Sem preço, as cirurgias de {convenio.name} ficam fora da comparação.</p>)}
    {visible.length > 0 && <>
      <div className="table-wrap options-table-wrap"><table className="convenio-prices-table" aria-label={`Preços de ${convenio.name}`}>
        <thead><tr><th>Procedimento</th><th>Valor</th><th>Vigência</th><th><span className="sr-only">Ações</span></th></tr></thead>
        <tbody>{visible.map((price) => {
          const status = priceStatus(price, today);
          return <tr key={price.id}>
            <td data-label="Procedimento"><span className="convenio-prices-name"><strong>{price.cbhpmCodigo}</strong>{nameOf(price.cbhpmCodigo) && <span>{nameOf(price.cbhpmCodigo)}</span>}</span></td>
            <td data-label="Valor"><strong>{formatCurrency(price.valorNegociado)}</strong></td>
            <td data-label="Vigência"><span className="convenio-prices-term"><span className={`status-pill ${status.className}`}>{status.label}</span><span>{price.vigenciaFinal ? `${toDisplayDate(price.vigenciaInicio)} a ${toDisplayDate(price.vigenciaFinal)}` : `Desde ${toDisplayDate(price.vigenciaInicio)}`}</span></span></td>
            <td data-label="Ações"><div className="row-actions">
              <IconButton label={`Editar preço de ${price.cbhpmCodigo}`} title="Editar" onClick={() => { setSuccess(''); setEditing(price); }}><Pencil size={17} /></IconButton>
              <IconButton label={`Excluir preço de ${price.cbhpmCodigo}`} title="Excluir" disabled={deletion.isPending} onClick={() => askDelete(price)}><Trash2 size={17} /></IconButton>
            </div></td>
          </tr>;
        })}</tbody>
      </table></div>
      {totalPages > 1 && <div className="options-pagination"><span>Página {visiblePage} de {totalPages}</span><div>
        <IconButton label="Página anterior dos preços" title="Página anterior" disabled={visiblePage === 1} onClick={() => setPage(visiblePage - 1)}><ChevronLeft size={18} /></IconButton>
        <IconButton label="Próxima página dos preços" title="Próxima página" disabled={visiblePage === totalPages} onClick={() => setPage(visiblePage + 1)}><ChevronRight size={18} /></IconButton>
      </div></div>}
    </>}
    {success && <ToastMessage type="success" icon={<CheckCircle2 size={17} />}>{success}</ToastMessage>}
    {error && <AlertMessage type="error">{getErrorMessage(error)}</AlertMessage>}
    {editing && <ConvenioPriceModal session={session} companyName={companyName} convenio={convenio} price={editing === 'new' ? null : editing}
      procedureName={editing === 'new' ? '' : nameOf(editing.cbhpmCodigo)} onClose={() => setEditing(null)}
      onSaved={(saved) => { setEditing(null); setSuccess(`Preço de ${saved.cbhpmCodigo} salvo: ${formatCurrency(saved.valorNegociado)}.`); refresh(); }} />}
    {confirmationDialog}
  </section>;
}
