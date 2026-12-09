import { useEffect, useState, type FormEvent } from 'react';
import { ExternalLink, Newspaper, Search, X } from 'lucide-react';
import { getNoticiasGoogle, getNoticiasSaude, type NoticiaCategoria, type NoticiaSaude } from '../../services';
import { useWeatherPreference } from '../weather/WeatherPreferenceProvider';
import { useNewsPreference } from './NewsPreferenceProvider';
import './news.css';

type Filter = 'todas' | NoticiaCategoria;
type Source = 'local' | 'agencia' | 'ministerio' | 'todas';
type ListState = { key: string; items: NoticiaSaude[] | null; failed: boolean };

const CACHE_MS = 15 * 60_000;
const cache = new Map<string, { at: number; items: NoticiaSaude[] }>();
const PAGE = 3;
const MAX_EXPANDED = 9;
const PUBLIC_KEY = 'publicas';
const filters: { id: Filter; label: string }[] = [
  { id: 'todas', label: 'Todas' },
  { id: 'cirurgia', label: 'Cirurgia e hospitais' },
  { id: 'ans', label: 'ANS e planos' },
];
const publicSource: Partial<Record<Source, string>> = { agencia: 'Agência Brasil', ministerio: 'Ministério da Saúde' };
// Mesma regra da API: letras, números, espaço, hífen, apóstrofo e ponto; sem operadores de busca.
const TERM_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} '\-.]*$/u;

// Para testes e troca de sessão.
export function clearNewsCache() { cache.clear(); }

// "agora", "há 15 min", "há 3 h", "ontem", "há 4 dias" ou a data.
export function relativeTime(iso: string, now = Date.now()) {
  const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.round(hours / 24);
  if (days === 1) return 'ontem';
  if (days < 7) return `há ${days} dias`;
  return new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' }).format(new Date(iso));
}

const safeLink = (link: string) => { try { return new URL(link).protocol === 'https:'; } catch { return false; } };
const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// Carrega uma lista (públicas ou uma consulta ao Google) com cache por chave; null enquanto carrega.
function useNewsList(token: string, key: string | null) {
  const [state, setState] = useState<ListState | null>(null);
  useEffect(() => {
    if (!key) return;
    let active = true;
    const hit = cache.get(key);
    Promise.resolve()
      .then(() => {
        if (hit && Date.now() - hit.at < CACHE_MS) return hit.items;
        if (key === PUBLIC_KEY) return getNoticiasSaude(token);
        const [, cidade, uf, termo] = JSON.parse(key) as [string, string | null, string | null, string | null];
        return getNoticiasGoogle(token, { cidade, uf, termo });
      })
      .then(data => {
        if (!active) return;
        const items = (Array.isArray(data) ? data : []).filter(item => safeLink(item.link));
        cache.set(key, { at: Date.now(), items });
        setState({ key, items, failed: false });
      })
      .catch(() => { if (active) setState({ key, items: null, failed: true }); });
    return () => { active = false; };
  }, [token, key]);
  return key && state?.key === key ? state : null;
}

// Seção do Painel: notícias de saúde com escolha de fonte (locais via Google por padrão), busca e filtro por tema.
export function DashboardNews({ token }: { token: string }) {
  const preference = useNewsPreference();
  const city = useWeatherPreference()?.city ?? null;
  const visible = preference?.visible ?? false;
  const [source, setSource] = useState<Source>('local');
  const [draft, setDraft] = useState('');
  const [term, setTerm] = useState('');
  const [termError, setTermError] = useState('');
  const [filter, setFilter] = useState<Filter>('todas');
  const [expanded, setExpanded] = useState(false);

  const needsGoogle = visible && (source === 'local' || source === 'todas');
  const needsPublic = visible && source !== 'local';
  const googleKey = needsGoogle ? JSON.stringify(['google', city?.nome ?? null, city?.uf ?? null, term || null]) : null;
  const google = useNewsList(token, googleKey);
  const publicas = useNewsList(token, needsPublic ? PUBLIC_KEY : null);

  if (!visible) return null;

  const loading = (needsGoogle && !google) || (needsPublic && !publicas);
  const failed = (!needsGoogle || google?.failed) && (!needsPublic || publicas?.failed);
  const termText = normalize(term);
  const publicItems = (publicas?.items ?? [])
    .filter(item => !publicSource[source] || item.fonte === publicSource[source])
    .filter(item => !termText || normalize(`${item.titulo} ${item.resumo ?? ''}`).includes(termText));
  const merged = [...(needsGoogle ? google?.items ?? [] : []), ...(needsPublic ? publicItems : [])];
  const all = (source === 'todas' ? [...merged].sort((a, b) => Date.parse(b.publicadoEm) - Date.parse(a.publicadoEm)) : merged)
    .filter((item, index, list) => list.findIndex(other => other.link === item.link) === index);
  const counts: Record<Filter, number> = {
    todas: all.length,
    cirurgia: all.filter(item => item.categorias.includes('cirurgia')).length,
    ans: all.filter(item => item.categorias.includes('ans')).length,
  };
  const filtered = filter === 'todas' ? all : all.filter(item => item.categorias.includes(filter));
  const shown = expanded ? filtered.slice(0, MAX_EXPANDED) : filtered.slice(0, PAGE);
  const titleId = 'dashboard-news-title';
  const localLabel = city ? `Locais: ${city.nome}/${city.uf}` : 'Google Notícias (Brasil)';
  const reset = () => { setFilter('todas'); setExpanded(false); };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = draft.trim().replace(/\s+/g, ' ');
    if (value && (value.length < 2 || value.length > 80 || !TERM_PATTERN.test(value))) {
      setTermError('Use de 2 a 80 letras ou números, sem símbolos.');
      return;
    }
    setTermError('');
    setTerm(value);
    reset();
  };
  const clearSearch = () => { setDraft(''); setTerm(''); setTermError(''); reset(); };

  const emptyText = term
    ? `Nenhuma notícia encontrada para "${term}" nesta fonte nos últimos 30 dias.`
    : filter === 'todas' ? 'Nenhuma notícia de saúde nos últimos dias.'
      : `Nenhuma notícia sobre ${filter === 'cirurgia' ? 'cirurgias e hospitais' : 'ANS e planos de saúde'} nos últimos 30 dias.`;
  const footer = source === 'local' ? 'Fonte: Google Notícias (veículos diversos).'
    : source === 'todas' ? 'Fontes: Google Notícias, Agência Brasil e Ministério da Saúde.'
      : `Fonte: ${publicSource[source]}.`;

  return <section className="dashboard-news" aria-labelledby={titleId} aria-busy={loading}>
    <div className="dashboard-news-header">
      <h3 id={titleId}><Newspaper size={18} aria-hidden="true" />Notícias de saúde</h3>
      <div className="dashboard-news-filters" role="group" aria-label="Filtrar notícias por tema">
        {filters.map(item => <button key={item.id} type="button" aria-pressed={filter === item.id}
          className={filter === item.id ? 'is-active' : ''} onClick={() => { setFilter(item.id); setExpanded(false); }}>
          {item.label}{!loading && !failed && <span>{counts[item.id]}</span>}
        </button>)}
      </div>
    </div>

    <div className="dashboard-news-toolbar">
      <label className="dashboard-news-source">
        <span>Fonte</span>
        <select value={source} onChange={event => { setSource(event.target.value as Source); reset(); }}>
          <option value="local">{localLabel}</option>
          <option value="agencia">Agência Brasil</option>
          <option value="ministerio">Ministério da Saúde</option>
          <option value="todas">Todas as fontes</option>
        </select>
      </label>
      <form className="dashboard-news-search" role="search" aria-label="Buscar notícias" onSubmit={submit}>
        <label htmlFor="dashboard-news-term" className="sr-only">Buscar notícias por palavra ou tema</label>
        <Search size={16} aria-hidden="true" />
        <input id="dashboard-news-term" type="search" value={draft} maxLength={80} placeholder="Buscar por palavra ou tema, ex.: dengue"
          aria-invalid={termError ? true : undefined} aria-describedby="dashboard-news-term-hint"
          onChange={event => { setDraft(event.target.value); if (!event.target.value) clearSearch(); }} />
        {term && <button type="button" className="dashboard-news-clear" onClick={clearSearch} aria-label="Limpar busca"><X size={15} aria-hidden="true" /></button>}
        <button type="submit">Buscar</button>
      </form>
    </div>
    <p id="dashboard-news-term-hint" className={termError ? 'dashboard-news-hint is-error' : 'dashboard-news-hint'} role={termError ? 'alert' : undefined}>
      {termError || (source !== 'agencia' && source !== 'ministerio'
        ? `${city ? '' : 'Escolha a cidade do Clima em Opções para ver notícias locais. '}A busca vai para o Google Notícias: não digite dados de pacientes.`
        : 'A busca filtra as notícias desta fonte.')}
    </p>

    {loading ? <ul className="dashboard-news-grid" aria-hidden="true">
      {Array.from({ length: 3 }, (_, index) => <li key={index} className="dashboard-news-card is-loading"><span /><span /><span /></li>)}
    </ul>
      : failed ? <p className="dashboard-news-empty">Não foi possível carregar as notícias desta fonte agora. Tente outra fonte ou mais tarde.</p>
      : shown.length === 0 ? <p className="dashboard-news-empty">
        {emptyText}
        {filter !== 'todas' && <button type="button" onClick={() => setFilter('todas')}>Ver todas</button>}
        {term && filter === 'todas' && <button type="button" onClick={clearSearch}>Limpar busca</button>}
      </p>
      : <ul className="dashboard-news-grid">
        {shown.map(item => <li key={item.link} className="dashboard-news-card">
          <a href={item.link} target="_blank" rel="noopener noreferrer">
            <span className="dashboard-news-meta">
              {item.fonte} · <time dateTime={item.publicadoEm} title={new Date(item.publicadoEm).toLocaleString('pt-BR')}>{relativeTime(item.publicadoEm)}</time>
            </span>
            <strong>{item.titulo}</strong>
            {item.resumo && <span className="dashboard-news-summary">{item.resumo}</span>}
            <span className="dashboard-news-tags">
              {item.categorias.includes('cirurgia') && <span>Cirurgia e hospitais</span>}
              {item.categorias.includes('ans') && <span>ANS e planos</span>}
              <ExternalLink size={13} aria-hidden="true" /><span className="sr-only">(abre em nova aba)</span>
            </span>
          </a>
        </li>)}
      </ul>}

    <div className="dashboard-news-footer">
      <span>{footer} O conteúdo é dos sites de origem.</span>
      {filtered.length > PAGE && <button type="button" onClick={() => setExpanded(value => !value)}>
        {expanded ? 'Ver menos' : `Ver mais (${Math.min(filtered.length, MAX_EXPANDED) - PAGE})`}
      </button>}
    </div>
  </section>;
}
