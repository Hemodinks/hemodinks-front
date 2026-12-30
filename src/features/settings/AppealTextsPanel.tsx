import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileText } from 'lucide-react';
import { useState } from 'react';
import { getMotivosGlosa, updateJustificativaRecurso, type MotivoGlosa } from '../../services';
import { AlertMessage, Button, DataPanel, SelectField, ToastMessage } from '../../shared/components/ui';
import { queryKeys } from '../../shared/queryKeys';
import { getErrorMessage } from '../../shared/utils/formatters';
import type { AuthSession } from '../../types';
import { SettingsCardHeading } from './SettingsCardHeading';
import './agreed-value-settings.css';

const MAX_LENGTH = 2000; // mesmo limite da API

// Opções → Convênios (#542, Administrador/SuperAdministrador): justificativa da carta de recurso para cada motivo de glosa.
export function AppealTextsPanel({ session }: { session: AuthSession }) {
  const queryClient = useQueryClient();
  const queryKey = queryKeys.motivosGlosa(session.token);
  const query = useQuery({ queryKey, queryFn: () => getMotivosGlosa(session.token) });
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<number, string | undefined>>({});
  const [success, setSuccess] = useState('');
  const reasons = Array.isArray(query.data) ? query.data : [];
  const current = reasons.find((item) => item.id === selectedId) ?? reasons[0];
  const saved = current?.justificativaRecurso ?? '';
  const text = current ? drafts[current.id] ?? saved : '';

  const mutation = useMutation({
    mutationFn: ({ id, value }: { id: number; value: string }) => updateJustificativaRecurso(session.token, id, value),
    onSuccess: (item) => {
      queryClient.setQueryData<MotivoGlosa[]>(queryKey, (data) => data?.map((other) => other.id === item.id ? item : other));
      setDrafts((all) => ({ ...all, [item.id]: undefined }));
      setSuccess(item.justificativaPersonalizada ? `Texto de “${item.descricao}” salvo.` : `“${item.descricao}” voltou ao texto padrão.`);
    },
  });
  const save = (value: string) => { setSuccess(''); if (current) mutation.mutate({ id: current.id, value }); };
  const getState = (item: MotivoGlosa) => {
    const draft = drafts[item.id];
    if (draft != null && draft !== item.justificativaRecurso) return ' (não salvo)';
    return item.justificativaPersonalizada ? ' (texto da clínica)' : '';
  };

  return <DataPanel className="system-settings-panel appeal-texts" data-tour="options-appeal-texts">
    <SettingsCardHeading icon={<FileText size={19} />} eyebrow="Passo 3" title="Textos da carta de recurso"
      description="Justificativa que já vem escrita na carta, conforme o motivo da glosa. Quem gera a carta ainda pode ajustar o texto." />
    {query.isPending && <p className="helper-text" role="status">Carregando motivos…</p>}
    {query.isError && <AlertMessage type="error">{getErrorMessage(query.error)}</AlertMessage>}
    {query.isSuccess && !current && <p className="helper-text">Nenhum motivo de glosa cadastrado na clínica.</p>}
    {current && <form className="appeal-texts-form" onSubmit={(event) => { event.preventDefault(); save(text); }}>
      <SelectField label="Motivo da glosa" value={current.id} disabled={mutation.isPending}
        onChange={(event) => { setSuccess(''); mutation.reset(); setSelectedId(Number(event.target.value)); }}>
        {reasons.map((item) => <option key={item.id} value={item.id}>{item.descricao}{getState(item)}</option>)}
      </SelectField>
      <label>Justificativa
        <textarea rows={6} maxLength={MAX_LENGTH} value={text} disabled={mutation.isPending}
          onChange={(event) => { setSuccess(''); setDrafts((all) => ({ ...all, [current.id]: event.target.value })); }} />
      </label>
      <p className="helper-text">{current.justificativaPersonalizada ? 'Texto da clínica.' : 'Texto padrão do sistema.'} {text.length}/{MAX_LENGTH} caracteres.</p>
      <div className="appeal-texts-actions">
        {current.justificativaPersonalizada && <Button disabled={mutation.isPending} onClick={() => save('')}>Voltar ao texto padrão</Button>}
        <Button type="submit" variant="primary" disabled={mutation.isPending || text.trim() === saved || !text.trim()}>{mutation.isPending ? 'Salvando…' : 'Salvar texto'}</Button>
      </div>
      {success && <ToastMessage type="success" icon={<CheckCircle2 size={17} />}>{success}</ToastMessage>}
      {mutation.isError && <AlertMessage type="error">{getErrorMessage(mutation.error)}</AlertMessage>}
    </form>}
  </DataPanel>;
}
