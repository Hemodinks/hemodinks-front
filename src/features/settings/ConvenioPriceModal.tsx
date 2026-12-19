import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { List, X } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import { getCbhpmGeral, saveConvenioPreco, type ConvenioPreco } from '../../services';
import { DateInput } from '../../shared/components/DateInput';
import { Modal } from '../../shared/components/Modal';
import { AlertMessage, Button, ComboboxField, IconButton, TextField } from '../../shared/components/ui';
import { queryKeys } from '../../shared/queryKeys';
import { formatCurrency, formatCurrencyInput, getErrorMessage, isValidDate, toDatePickerValue, toDisplayDate } from '../../shared/utils/formatters';
import type { AuthSession } from '../../types';

type Props = {
  session: AuthSession;
  companyName?: string;
  convenio: { id: number; name: string };
  price: ConvenioPreco | null;
  procedureName: string;
  onClose: () => void;
  onSaved: (price: ConvenioPreco) => void;
};

const ProcedurePickerModal = lazy(() => import('./ProcedurePickerModal').then((module) => ({ default: module.ProcedurePickerModal })));

type Chosen = { code: string; name: string };
const SEARCH_DELAY_MS = 300;
const FAR_DATE = '31/12/2099'; // preço pode começar ou acabar no futuro (o padrão do campo limita a hoje)
const onlyDigits = (value: string) => value.replace(/\D/g, '');
const toOption = (code: string, name: string) => `${onlyDigits(code)} - ${name}`;
const parseMoney = (value: string) => Number(value.replace(/\D/g, '')) / 100;

export function ConvenioPriceModal({ session, companyName, convenio, price, procedureName, onClose, onSaved }: Props) {
  // Escolhido vira um quadro com o nome inteiro; enquanto não há escolha, vale o que foi digitado.
  const [chosen, setChosen] = useState<Chosen | null>(price ? { code: price.cbhpmCodigo, name: procedureName } : null);
  const [procedure, setProcedure] = useState('');
  const [picking, setPicking] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [value, setValue] = useState(price ? formatCurrency(price.valorNegociado) : '');
  const [start, setStart] = useState(price ? toDisplayDate(price.vigenciaInicio) : '');
  const [end, setEnd] = useState(price?.vigenciaFinal ? toDisplayDate(price.vigenciaFinal) : '');
  const [submitted, setSubmitted] = useState(false);
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(procedure.trim()), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [procedure]);
  const query = { search, page: 1, pageSize: 20 };
  const proceduresQuery = useQuery({
    queryKey: queryKeys.cbhpm(session.token, query),
    queryFn: () => getCbhpmGeral(session.token, query),
    enabled: search.length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });
  const items = proceduresQuery.data?.items ?? [];
  const code = chosen ? onlyDigits(chosen.code) : /^[\d.\-\s]+$/.test(procedure) ? onlyDigits(procedure) : '';
  const choose = (item: { codigo: string; procedimento: string }) => {
    setChosen({ code: onlyDigits(item.codigo), name: item.procedimento });
    setPicking(false);
    setProcedure('');
  };
  const typeProcedure = (text: string) => {
    const item = items.find((option) => toOption(option.codigo, option.procedimento) === text);
    if (item) choose(item); else setProcedure(text);
  };
  // O campo some quando o procedimento é escolhido (e volta em "Trocar"): o foco segue para o próximo passo.
  const hasChosen = chosen != null;
  const previousChosen = useRef(hasChosen);
  useEffect(() => {
    if (previousChosen.current === hasChosen) return undefined;
    previousChosen.current = hasChosen;
    const timer = window.setTimeout(() => formRef.current?.querySelector<HTMLInputElement>(hasChosen ? '[data-price-value] input' : '[role="combobox"]')?.focus(), 50);
    return () => window.clearTimeout(timer);
  }, [hasChosen]);
  const mutation = useMutation({
    mutationFn: () => saveConvenioPreco(session.token, {
      id: price?.id,
      convenioId: convenio.id,
      cbhpmCodigo: code,
      valorNegociado: parseMoney(value),
      percentualPrincipal: price?.percentualPrincipal ?? 100,
      percentualAuxiliar1: price?.percentualAuxiliar1 ?? 0,
      percentualAuxiliar2: price?.percentualAuxiliar2 ?? 0,
      vigenciaInicio: `${toDatePickerValue(start)}T00:00:00`,
      vigenciaFinal: end ? `${toDatePickerValue(end)}T00:00:00` : null,
      ativo: true,
    }),
    onSuccess: onSaved,
  });

  const errors = {
    procedure: code ? '' : 'Escolha o procedimento ou digite o código CBHPM.',
    value: parseMoney(value) > 0 ? '' : 'Informe o valor negociado.',
    start: isValidDate(start) ? '' : 'Informe a data de início (dd/mm/aaaa).',
    end: !end ? '' : !isValidDate(end) ? 'Complete a data ou deixe em branco.'
      : isValidDate(start) && toDatePickerValue(end) < toDatePickerValue(start) ? 'O fim não pode ser antes do início.' : '',
  };
  const shown = (key: keyof typeof errors) => submitted ? errors[key] : '';
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!Object.values(errors).some(Boolean) && !mutation.isPending) mutation.mutate();
  };

  // Com a lista aberta por cima, Esc fecha só a lista.
  return <><Modal titleId="convenio-price-title" className="convenio-price-modal" onClose={picking ? () => setPicking(false) : onClose}>
    <div className="panel-title">
      <div><span className="eyebrow">{convenio.name}</span><h2 id="convenio-price-title">{price ? 'Editar preço' : 'Novo preço'}</h2></div>
      <IconButton label="Fechar preço" title="Fechar" tone="muted" onClick={onClose}><X size={18} /></IconButton>
    </div>
    <form ref={formRef} className="convenio-price-form" noValidate onSubmit={submit}>
      <div>
        {chosen ? <div className="convenio-price-chosen" role="group" aria-label="Procedimento escolhido">
          <span><small>Procedimento</small><strong>{chosen.name || `Código ${chosen.code}`}</strong>{chosen.name && <small>CBHPM {chosen.code}</small>}</span>
          <Button onClick={() => setChosen(null)} aria-label="Trocar procedimento">Trocar</Button>
        </div> : <div className="convenio-price-search">
          <ComboboxField label="Procedimento" value={procedure} onValueChange={typeProcedure} placeholder="Digite o nome ou o código" maxLength={300}
            options={items.map((item) => toOption(item.codigo, item.procedimento))}
            noOptionsLabel={search.length < 2 ? 'Digite ao menos 2 caracteres ou abra a lista.' : proceduresQuery.isFetching ? 'Buscando…' : 'Nenhum procedimento encontrado.'}
            aria-invalid={Boolean(shown('procedure')) || undefined} aria-describedby="convenio-price-procedure-error" />
          <Button onClick={() => setPicking(true)} aria-label="Ver lista de procedimentos"><List size={17} aria-hidden="true" />Ver lista</Button>
        </div>}
        <small id="convenio-price-procedure-error" className="convenio-price-error" role={shown('procedure') ? 'alert' : undefined}>{shown('procedure')}</small>
      </div>
      <div data-price-value>
        <TextField label="Valor negociado" value={value} inputMode="numeric" placeholder="R$ 0,00" onValueChange={(text) => setValue(formatCurrencyInput(text))}
          aria-invalid={Boolean(shown('value')) || undefined} aria-describedby="convenio-price-value-error" />
        <small id="convenio-price-value-error" className="convenio-price-error" role={shown('value') ? 'alert' : undefined}>{shown('value')}</small>
      </div>
      <div className="convenio-price-dates">
        <DateInput id="convenio-price-start" label="Vale a partir de" value={start} onChange={setStart} max={FAR_DATE} error={shown('start')} />
        <DateInput id="convenio-price-end" label="Vale até (opcional)" value={end} onChange={setEnd} max={FAR_DATE} error={shown('end')} />
      </div>
      <p className="helper-text convenio-price-tip"><strong>Houve reajuste?</strong> Encerre o preço atual na véspera e cadastre outro. Cada cirurgia usa o preço que valia na data dela.</p>
      {mutation.isError && <AlertMessage type="error">{getErrorMessage(mutation.error)}</AlertMessage>}
      <div className="convenio-price-actions">
        <Button onClick={onClose}>Cancelar</Button>
        <Button type="submit" variant="primary" disabled={mutation.isPending}>{mutation.isPending ? 'Salvando…' : 'Salvar preço'}</Button>
      </div>
    </form>
  </Modal>
    {picking && <Suspense fallback={null}><ProcedurePickerModal session={session} companyName={companyName} onSelect={choose} onClose={() => setPicking(false)} /></Suspense>}
  </>;
}
