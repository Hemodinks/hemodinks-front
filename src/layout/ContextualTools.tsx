import { type RefObject, useEffect, useId, useRef, useState } from 'react';
import { Calculator as CalculatorIcon, CircleHelp, X } from 'lucide-react';
import type { AppView } from '../appTypes';
import { Calculator } from '../features/calculator/Calculator';
import { useCalculatorPreference } from '../features/calculator/CalculatorPreferenceProvider';
import { CONTEXTUAL_FLOWS } from './contextualFlows';
import { ContextualFlowDrawer } from './ContextualFlowDrawer';
import { ContextualToolTrigger } from './ContextualToolTrigger';
import './styles/contextual-tools.css';
import { trackUsage } from '../features/usage/usageTracker';

export function ContextualTools({ activeView }: { activeView: AppView }) {
  const { visible } = useCalculatorPreference();
  const [open, setOpen] = useState<'help' | 'calculator' | null>(null);
  const helpId = useId();
  const calculatorId = useId();
  const root = useRef<HTMLElement>(null);
  const helpTrigger = useRef<HTMLButtonElement>(null);
  const calculatorTrigger = useRef<HTMLButtonElement>(null);
  const active = open === 'calculator' && !visible ? null : open;
  useEffect(() => {
    if (active) root.current?.scrollIntoView?.({ block: 'nearest', behavior: 'instant' });
  }, [active]);
  const recolhido = useRecolherAoRolar(root, active);
  // #292: calculadora oculta nas preferências fecha o painel na própria renderização.
  if (!visible && open === 'calculator') setOpen(null);
  const close = () => {
    (active === 'help' ? helpTrigger : calculatorTrigger).current?.focus();
    setOpen(null);
  };

  // Escape delegado: os gatilhos e painéis internos são controles nativos; a área só fecha o painel aberto.
  // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
  return <aside ref={root} className={`contextual-tools contextual-flow-drawer view-${activeView}${active ? ' is-open' : ''}${recolhido && !active ? ' is-recolhido' : ''}`}
    aria-label="Ajuda contextual" onKeyDown={event => {
      if (event.key === 'Escape' && active) { event.preventDefault(); event.stopPropagation(); close(); }
    }}>
    <div className="contextual-tool-triggers">
      <ContextualToolTrigger ref={helpTrigger} expanded={active === 'help'} panelId={helpId} className="contextual-tool-help"
        aria-label={active === 'help' ? 'Como usar: fechar ajuda da tela' : `Como usar: abrir ajuda de ${CONTEXTUAL_FLOWS[activeView].title}`}
        data-tour="help-menu" icon={active === 'help' ? <X size={21} /> : <CircleHelp size={21} />}
        onClick={() => { if (open !== 'help') trackUsage('acao:como-usar'); setOpen(current => current === 'help' ? null : 'help'); }}>Como usar</ContextualToolTrigger>
      {visible && <ContextualToolTrigger ref={calculatorTrigger} expanded={active === 'calculator'} panelId={calculatorId}
        aria-label={active === 'calculator' ? 'Fechar calculadora' : 'Abrir calculadora'}
        icon={active === 'calculator' ? <X size={21} /> : <CalculatorIcon size={21} />}
        onClick={() => { if (open !== 'calculator') trackUsage('acao:calculadora'); setOpen(current => current === 'calculator' ? null : 'calculator'); }}>Calculadora</ContextualToolTrigger>}
    </div>
    <div className="contextual-tool-panels">
      <div id={helpId} hidden={active !== 'help'}>
        <ContextualFlowDrawer activeView={activeView} embedded open={active === 'help'}
          onOpenChange={value => setOpen(value ? 'help' : null)} />
      </div>
      <div id={calculatorId} className="contextual-flow-panel" hidden={active !== 'calculator'}>
        {active === 'calculator' && <Calculator onClose={close} />}
      </div>
    </div>
  </aside>;
}

const CAMPO_DE_TEXTO = 'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]), textarea, select, [contenteditable="true"]';

// No celular os botões flutuam sobre o conteúdo: somem ao rolar para baixo ou ao digitar num campo com o teclado
// virtual aberto e voltam ao rolar para cima, no topo ou no fim da página. O CSS só aplica isso no celular.
// #452: o teclado é detectado pela área visível (visualViewport) bem menor que a altura sem teclado; campo focado
// sem teclado (emulação no computador, tablet com teclado físico) mantém os botões. Sem visualViewport, recolhe no foco.
function useRecolherAoRolar(root: RefObject<HTMLElement | null>, painel: string | null) {
  const [recolhido, setRecolhido] = useState(false);
  // Abrir ou fechar um painel sempre mostra os botões: senão, a rolagem com o painel aberto os deixaria escondidos.
  const [painelVisto, setPainelVisto] = useState(painel);
  if (painelVisto !== painel) { setPainelVisto(painel); setRecolhido(false); }
  useEffect(() => {
    let ultimo = window.scrollY;
    let focado = false;
    const viewport = window.visualViewport;
    let alturaSemTeclado = window.innerHeight;
    const tecladoAberto = () => !viewport || viewport.height < alturaSemTeclado * 0.75;
    const onViewportResize = () => {
      if (focado) setRecolhido(tecladoAberto());
      else alturaSemTeclado = window.innerHeight;
    };
    const campo = (alvo: EventTarget | null) =>
      alvo instanceof Element && alvo.matches(CAMPO_DE_TEXTO) && !root.current?.contains(alvo);
    const onScroll = () => {
      const y = window.scrollY;
      const noFim = window.innerHeight + y >= document.documentElement.scrollHeight - 4;
      if (y < 16 || noFim || y < ultimo - 4) setRecolhido(false);
      else if (y > ultimo + 4) setRecolhido(true);
      ultimo = y;
    };
    const onFocusIn = (event: FocusEvent) => {
      if (!campo(event.target)) return;
      focado = true;
      setRecolhido(tecladoAberto());
    };
    const onFocusOut = (event: FocusEvent) => {
      if (campo(event.target) && !campo(event.relatedTarget)) { focado = false; setRecolhido(false); }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    viewport?.addEventListener('resize', onViewportResize);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      window.removeEventListener('scroll', onScroll);
      viewport?.removeEventListener('resize', onViewportResize);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, [root]);
  return recolhido;
}
