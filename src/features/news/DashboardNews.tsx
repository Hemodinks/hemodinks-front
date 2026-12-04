import { useEffect, useState } from 'react';
import { ExternalLink, Newspaper } from 'lucide-react';
import { getNoticiasSaude, type NoticiaCategoria, type NoticiaSaude } from '../../services';
import { useNewsPreference } from './NewsPreferenceProvider';
import './news.css';

type Filter = 'todas' | NoticiaCategoria;
type State = { items: NoticiaSaude[] | null; failed: boolean };

const CACHE_MS = 15 * 60_000;
let cache: { at: number; items: NoticiaSaude[] } | null = null;
const PAGE = 3;
const MAX_EXPANDED = 9;
const filters: { id: Filter; label: string }[] = [
  { id: 'todas', label: 'Todas' },
  { id: 'cirurgia', label: 'Cirurgia e hospitais' },
  { id: 'ans', label: 'ANS e planos' },
];

// Para testes e troca de sessão.
export function clearNewsCache() { cache = null; }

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

// Seção do Painel: manchetes de saúde de fontes públicas, com filtro e link para a origem.
export function DashboardNews({ token }: { token: string }) {
  const preference = useNewsPreference();
  const visible = preference?.visible ?? false;
  const [state, setState] = useState<State | null>(null);
  const [filter, setFilter] = useState<Filter>('todas');
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    Promise.resolve()
      .then(() => cache && Date.now() - cache.at < CACHE_MS ? cache.items : getNoticiasSaude(token))
      .then(data => {
        if (!active) return;
        const items = (Array.isArray(data) ? data : []).filter(item => safeLink(item.link));
        cache = { at: Date.now(), items };
        setState({ items, failed: false });
      })
      .catch(() => { if (active) setState({ items: null, failed: true }); });
    return () => { active = false; };
  }, [token, visible]);

  if (!visible || state?.failed) return null;
  const all = state?.items ?? [];
  const counts: Record<Filter, number> = {
    todas: all.length,
    cirurgia: all.filter(item => item.categorias.includes('cirurgia')).length,
    ans: all.filter(item => item.categorias.includes('ans')).length,
  };
  const filtered = filter === 'todas' ? all : all.filter(item => item.categorias.includes(filter));
  const shown = expanded ? filtered.slice(0, MAX_EXPANDED) : filtered.slice(0, PAGE);
  const titleId = 'dashboard-news-title';

  return <section className="dashboard-news" aria-labelledby={titleId} aria-busy={!state}>
    <div className="dashboard-news-header">
      <h3 id={titleId}><Newspaper size={18} aria-hidden="true" />Notícias de saúde</h3>
      <div className="dashboard-news-filters" role="group" aria-label="Filtrar notícias">
        {filters.map(item => <button key={item.id} type="button" aria-pressed={filter === item.id}
          className={filter === item.id ? 'is-active' : ''} onClick={() => { setFilter(item.id); setExpanded(false); }}>
          {item.label}{state && <span>{counts[item.id]}</span>}
        </button>)}
      </div>
    </div>

    {!state ? <ul className="dashboard-news-grid" aria-hidden="true">
      {Array.from({ length: 3 }, (_, index) => <li key={index} className="dashboard-news-card is-loading"><span /><span /><span /></li>)}
    </ul>
      : shown.length === 0 ? <p className="dashboard-news-empty">
        {filter === 'todas' ? 'Nenhuma notícia de saúde nos últimos dias.'
          : `Nenhuma notícia sobre ${filter === 'cirurgia' ? 'cirurgias e hospitais' : 'ANS e planos de saúde'} nos últimos 30 dias.`}
        {filter !== 'todas' && <button type="button" onClick={() => setFilter('todas')}>Ver todas</button>}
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
      <span>Fontes: Agência Brasil e Ministério da Saúde. O conteúdo é dos sites de origem.</span>
      {filtered.length > PAGE && <button type="button" onClick={() => setExpanded(value => !value)}>
        {expanded ? 'Ver menos' : `Ver mais (${Math.min(filtered.length, MAX_EXPANDED) - PAGE})`}
      </button>}
    </div>
  </section>;
}
