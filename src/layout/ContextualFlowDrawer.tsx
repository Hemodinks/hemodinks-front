import { useId, useState } from 'react';
import { ChevronDown, CircleHelp, Play, RotateCcw, X } from 'lucide-react';
import type { AppView } from '../appTypes';
import { useTutorials } from '../features/tutorials/TutorialProvider';
import { CONTEXTUAL_FLOWS } from './contextualFlows';
import './styles/contextual-flow-drawer.css';
import { ContextualToolTrigger } from './ContextualToolTrigger';

type ContextualFlowDrawerProps = {
  activeView: AppView;
  embedded?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export function ContextualFlowDrawer({ activeView, embedded = false, open, onOpenChange }: ContextualFlowDrawerProps) {
  const panelId = useId();
  const viewFlows = CONTEXTUAL_FLOWS[activeView];
  const [localOpen, setLocalOpen] = useState(false);
  const isOpen = open ?? localOpen;
  const setIsOpen = (value: boolean) => { setLocalOpen(value); onOpenChange?.(value); };
  const [openFlowId, setOpenFlowId] = useState<string | null>(viewFlows.flows[0]?.id ?? null);
  const { activeTutorialId, completedTutorials, getTutorialsForView, startTutorial } = useTutorials();
  const tutorials = getTutorialsForView(activeView);

  // #292: trocar de tela reabre o primeiro fluxo na própria renderização.
  const [flowsFor, setFlowsFor] = useState(viewFlows.flows);
  if (flowsFor !== viewFlows.flows) {
    setFlowsFor(viewFlows.flows);
    setOpenFlowId(viewFlows.flows[0]?.id ?? null);
  }

  const Container = embedded ? 'div' : 'aside';
  return (
    <Container className={`contextual-flow-drawer view-${activeView} ${embedded ? 'is-embedded' : ''} ${isOpen ? 'is-open' : ''}`} aria-label={embedded ? undefined : 'Ajuda contextual'}>
      {!embedded && <ContextualToolTrigger expanded={isOpen} panelId={panelId}
        aria-label={isOpen ? 'Como usar: fechar ajuda da tela' : `Como usar: abrir ajuda de ${viewFlows.title}`}
        onClick={() => setIsOpen(!isOpen)} data-tour="help-menu"
        icon={isOpen ? <X size={21} /> : <CircleHelp size={21} />}>Como usar</ContextualToolTrigger>}

      <div id={panelId} className="contextual-flow-panel" hidden={!isOpen}>
        <header className="contextual-flow-heading">
          <span className="tool-panel-badge" aria-hidden="true"><CircleHelp size={18} /></span>
          <div>
            <span className="eyebrow">Guia da tela atual</span>
            <h2>{viewFlows.title}</h2>
          </div>
          <p>{viewFlows.description}</p>
        </header>

        {tutorials.length > 0 && (
          <section className="contextual-tutorial-mission" aria-label="Tutoriais interativos desta tela">
            <span className="eyebrow">{tutorials.length === 1 ? 'Tutorial guiado' : 'Tutoriais guiados'}</span>
            {tutorials.map((tutorial) => (
              <div className="contextual-tutorial-option" key={tutorial.id}>
                <div>
                  <h3>{tutorial.title}</h3>
                  <p>{tutorial.description}</p>
                </div>
                <button
                  type="button"
                  className="contextual-tutorial-start"
                  onClick={() => { setIsOpen(false); startTutorial(tutorial.id); }}
                  disabled={activeTutorialId != null}
                  data-tour={tutorial.id === 'reports-analytics' ? 'start-reports-tutorial' : `start-${tutorial.id}-tutorial`}
                  aria-label={completedTutorials.has(tutorial.id) ? `Reiniciar ${tutorial.title}` : `Iniciar ${tutorial.title}`}
                >
                  {completedTutorials.has(tutorial.id) ? <RotateCcw size={16} /> : <Play size={16} />}
                  <span>{completedTutorials.has(tutorial.id) ? 'Refazer' : 'Iniciar'}</span>
                </button>
              </div>
            ))}
          </section>
        )}

        <div className="contextual-flow-accordion">
          {viewFlows.flows.map((flow) => {
            const contentId = `${panelId}-${flow.id}`;
            const flowIsOpen = openFlowId === flow.id;
            return (
              <section className={`contextual-flow-item ${flowIsOpen ? 'is-open' : ''}`} key={flow.id}>
                <button
                  type="button"
                  className="contextual-flow-toggle"
                  aria-expanded={flowIsOpen}
                  aria-controls={contentId}
                  onClick={() => setOpenFlowId((current) => current === flow.id ? null : flow.id)}
                >
                  <span>{flow.title}</span>
                  <ChevronDown size={18} aria-hidden="true" />
                </button>
                <div id={contentId} className="contextual-flow-content" aria-hidden={!flowIsOpen}>
                  <div className="contextual-flow-content-inner">
                    <ol>
                      {flow.steps.map((step, index) => (
                        <li key={step}>
                          <span className="contextual-step-number" aria-hidden="true">{index + 1}</span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </Container>
  );
}
