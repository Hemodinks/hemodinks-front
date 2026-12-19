import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ChevronLeft, ChevronRight, Handshake } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getConvenios, getValorCombinadoConfiguracao, updateConvenioPercentual, updateConvenioPrazoRecursoGlosa, type ValorCombinadoConfiguracao } from '../../services';
import { AlertMessage, Button, DataPanel, SearchField, ToastMessage } from '../../shared/components/ui';
import { queryKeys } from '../../shared/queryKeys';
import { getErrorMessage } from '../../shared/utils/formatters';
import { ConvenioPricesPanel } from './ConvenioPricesPanel';
import { SettingsCardHeading } from './SettingsCardHeading';
import type { AuthSession, Convenio } from '../../types';
import './agreed-value-settings.css';

const MAX_DAYS = 365;
const SEARCH_FROM = 8; // com poucos convênios a busca só ocupa espaço
type Draft = { percentage?: string; days?: string };

const parsePercentage = (text: string) => text.trim() ? Number(text.trim().replace(',', '.')) : null;
const isValidPercentage = (text: string) => !text.trim() || (/^\d{1,3}([.,]\d{1,2})?$/.test(text.trim()) && (parsePercentage(text) ?? 0) <= 100);
const parseDays = (text: string) => text.trim() ? Number(text) : null;
const isValidDays = (text: string) => !text.trim() || (Number.isInteger(Number(text)) && Number(text) >= 1 && Number(text) <= MAX_DAYS);
const toText = (value?: number | null) => value == null ? '' : value.toLocaleString('pt-BR');
const normalize = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR');

// Opções → Convênios (Administrador/SuperAdministrador): percentual (#541), dias de recurso de glosa (#515) e preços
// (#541) do convênio escolhido, num lugar só. Tela larga: lista e detalhe lado a lado; celular: um de cada vez.
export function ConvenioRulesPanel({ session, companyName }: { session: AuthSession; companyName?: string }) {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [search, setSearch] = useState('');
  const [success, setSuccess] = useState('');
  const backRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const focusAfterRef = useRef<'detail' | 'list' | null>(null);
  const conveniosKey = queryKeys.convenios(session.token);
  const configKey = queryKeys.valorCombinadoConfiguracao(session.token);
  const conveniosQuery = useQuery({ queryKey: conveniosKey, queryFn: () => getConvenios(session.token) });
  const configQuery = useQuery({ queryKey: configKey, queryFn: () => getValorCombinadoConfiguracao(session.token) });
  const config = configQuery.data;
  const usesPercentage = config?.modelo === 'percentual-por-convenio';
  const convenios = [...(conveniosQuery.data ?? [])].sort((a, b) => a.descricaoConvenio.localeCompare(b.descricaoConvenio, 'pt-BR'));
  const visible = convenios.filter((item) => normalize(item.descricaoConvenio).includes(normalize(search.trim())));
  const current = convenios.find((item) => item.idConvenio === selectedId) ?? convenios[0];
  const savedPercentage = (id: number) => config?.convenios.find((item) => item.convenioId === id)?.percentualDemais ?? null;

  // No celular lista e detalhe trocam de lugar: o foco acompanha (na tela larga o botão de voltar não aparece).
  useEffect(() => {
    const target = focusAfterRef.current;
    focusAfterRef.current = null;
    if (target === 'detail' && backRef.current?.offsetParent) {
      backRef.current.focus();
      backRef.current.scrollIntoView?.({ block: 'start' });
    } else if (target === 'list') listRef.current?.querySelector<HTMLElement>('[data-last="true"]')?.focus();
  }, [selectedId]);
  const [lastId, setLastId] = useState<number | null>(null);
  const open = (id: number) => { focusAfterRef.current = 'detail'; setSuccess(''); setLastId(id); setSelectedId(id); };
  const close = () => { focusAfterRef.current = 'list'; setSuccess(''); setSelectedId(null); };

  const percentageText = (id: number) => drafts[id]?.percentage ?? toText(savedPercentage(id));
  const daysText = (item: Convenio) => drafts[item.idConvenio]?.days ?? (item.prazoRecursoGlosaDias?.toString() ?? '');
  const percentageChanged = (id: number) => Boolean(usesPercentage) && parsePercentage(percentageText(id)) !== savedPercentage(id);
  const daysChanged = (item: Convenio) => parseDays(daysText(item)) !== (item.prazoRecursoGlosaDias ?? null);
  const isChanged = (item: Convenio) => percentageChanged(item.idConvenio) || daysChanged(item);
  const edit = (id: number, patch: Draft) => { setSuccess(''); setDrafts((all) => ({ ...all, [id]: { ...all[id], ...patch } })); };
  const clearDraft = (id: number, field: keyof Draft) => setDrafts((all) => ({ ...all, [id]: { ...all[id], [field]: undefined } }));

  // Duas rotas na API: cada uma que der certo já fica salva na tela, mesmo se a outra falhar.
  const mutation = useMutation({
    mutationFn: async (item: Convenio) => {
      const id = item.idConvenio;
      if (percentageChanged(id)) {
        const saved = await updateConvenioPercentual(session.token, id, parsePercentage(percentageText(id)));
        queryClient.setQueryData<ValorCombinadoConfiguracao>(configKey, (data) => data && ({ ...data, convenios: [
          ...data.convenios.filter((other) => other.convenioId !== id), { convenioId: id, convenio: item.descricaoConvenio, percentualDemais: saved.percentualDemais },
        ] }));
        clearDraft(id, 'percentage');
        void queryClient.invalidateQueries({ queryKey: queryKeys.pagoXCombinadoRoot(session.token) });
      }
      if (daysChanged(item)) {
        const saved = await updateConvenioPrazoRecursoGlosa(session.token, id, parseDays(daysText(item)));
        queryClient.setQueryData<Convenio[]>(conveniosKey, (data) =>
          data?.map((other) => other.idConvenio === id ? { ...other, prazoRecursoGlosaDias: saved.prazoRecursoGlosaDias } : other));
        clearDraft(id, 'days');
      }
      return item;
    },
    onSuccess: (item) => setSuccess(`Regras de ${item.descricaoConvenio} salvas.`),
  });

  const percentageInvalid = Boolean(current && usesPercentage && !isValidPercentage(percentageText(current.idConvenio)));
  const daysInvalid = Boolean(current && !isValidDays(daysText(current)));

  return <DataPanel className="system-settings-panel convenio-rules">
    <SettingsCardHeading icon={<Handshake size={19} />} eyebrow="Passo 2" title="Regras e preços de cada convênio"
      description="Escolha um convênio para definir as regras dele e os preços combinados." />
    {(conveniosQuery.isPending || configQuery.isPending) && <p className="helper-text" role="status">Carregando convênios…</p>}
    {conveniosQuery.isError && <AlertMessage type="error">{getErrorMessage(conveniosQuery.error)}</AlertMessage>}
    {conveniosQuery.isSuccess && !convenios.length && <p className="helper-text">Nenhum convênio cadastrado na clínica.</p>}
    {current && !configQuery.isPending && <div className={`convenio-rules-layout ${selectedId == null ? '' : 'is-open'}`.trim()}>
      <div className="convenio-rules-list">
        {convenios.length >= SEARCH_FROM && <SearchField label="Buscar convênio" value={search} onValueChange={setSearch} placeholder="Nome do convênio" />}
        <ul ref={listRef} aria-label="Convênios da clínica" data-tour="options-convenios-list">
          {visible.map((item, index) => {
            const percentage = savedPercentage(item.idConvenio);
            return <li key={item.idConvenio}><button type="button" aria-current={item.idConvenio === current.idConvenio ? 'true' : undefined}
              data-last={item.idConvenio === lastId || undefined} data-tour-opens={index === 0 ? 'options-convenios-rules' : undefined} onClick={() => open(item.idConvenio)}>
              <span className="convenio-rules-item"><strong>{item.descricaoConvenio}</strong>
                <small>{usesPercentage && `${percentage == null ? `${config.percentualPadrao}% (padrão)` : `${toText(percentage)}%`} · `}
                  {item.prazoRecursoGlosaDias ? `${item.prazoRecursoGlosaDias} dias para recurso` : 'Sem prazo de recurso'}</small></span>
              {isChanged(item) && <span className="convenio-rules-unsaved">Não salvo</span>}
              <ChevronRight size={17} aria-hidden="true" />
            </button></li>;
          })}
        </ul>
        {!visible.length && <p className="helper-text" role="status">Nenhum convênio com esse nome.</p>}
      </div>

      <section className="convenio-rules-detail" aria-labelledby="convenio-rules-title">
        <button ref={backRef} type="button" className="ghost-button convenio-rules-back" data-tour-opens="options-convenios-list" onClick={close}>
          <ChevronLeft size={17} aria-hidden="true" />Todos os convênios</button>
        <h5 id="convenio-rules-title">{current.descricaoConvenio}</h5>
        <form className="convenio-rules-form" data-tour="options-convenios-rules" noValidate onSubmit={(event) => {
          event.preventDefault();
          setSuccess('');
          if (isChanged(current) && !percentageInvalid && !daysInvalid) mutation.mutate(current);
        }}>
          {config && <div className="convenio-rules-field">
            <label htmlFor="convenio-rules-percentage">Demais procedimentos da cirurgia</label>
            <span className="convenio-rules-input"><input id="convenio-rules-percentage" type="text" inputMode="decimal" maxLength={6}
              disabled={!usesPercentage} placeholder={usesPercentage ? String(config.percentualPadrao) : '100'} value={usesPercentage ? percentageText(current.idConvenio) : ''}
              aria-invalid={percentageInvalid || undefined} aria-describedby="convenio-rules-percentage-help"
              onChange={(event) => edit(current.idConvenio, { percentage: event.target.value })} /><span aria-hidden="true">% do preço</span></span>
            <small id="convenio-rules-percentage-help" className={percentageInvalid ? 'is-error' : undefined}>{percentageInvalid ? 'Use um número de 0 a 100.'
              : usesPercentage ? `O de maior preço vale 100%; os outros valem este percentual. Em branco, ${config.percentualPadrao}%.`
                : 'Sem uso agora: a clínica soma tudo a 100% (passo 1).'}</small>
          </div>}
          <div className="convenio-rules-field">
            <label htmlFor="convenio-rules-days">Prazo para recorrer de glosa</label>
            <span className="convenio-rules-input"><input id="convenio-rules-days" type="text" inputMode="numeric" maxLength={3} placeholder="Sem prazo" value={daysText(current)}
              aria-invalid={daysInvalid || undefined} aria-describedby="convenio-rules-days-help"
              onChange={(event) => edit(current.idConvenio, { days: event.target.value })} /><span aria-hidden="true">dias</span></span>
            <small id="convenio-rules-days-help" className={daysInvalid ? 'is-error' : undefined}>{daysInvalid ? `Use um número inteiro de 1 a ${MAX_DAYS}.`
              : 'Contados da data da glosa. Em branco, o prazo é informado no paciente.'}</small>
          </div>
          <Button type="submit" variant="primary" disabled={mutation.isPending || !isChanged(current) || percentageInvalid || daysInvalid}>
            {mutation.isPending ? 'Salvando…' : 'Salvar regras'}</Button>
        </form>
        {success && <ToastMessage type="success" icon={<CheckCircle2 size={17} />}>{success}</ToastMessage>}
        {mutation.isError && <AlertMessage type="error">{getErrorMessage(mutation.error)}</AlertMessage>}
        {config && <ConvenioPricesPanel key={current.idConvenio} session={session} companyName={companyName} convenio={{ id: current.idConvenio, name: current.descricaoConvenio }} />}
      </section>
    </div>}
  </DataPanel>;
}
