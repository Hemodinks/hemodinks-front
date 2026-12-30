import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Driver, PopoverDOM } from 'driver.js';
import type { AppView } from '../../appTypes';
import type { TutorialId } from './tutorialRegistry';
import { getCompletedTutorials, isTutorialHidden, isTutorialNarrationEnabled, markTutorialCompleted, setTutorialHidden, setTutorialNarrationEnabled } from './tutorialStorage';
import { pauseTutorialNarration, resumeTutorialNarration, speakTutorialNarration, stopTutorialNarration } from './speech';
import { TutorialAudioPlayer, type TutorialAudioState } from './TutorialAudioPlayer';
import { getTutorialNarration } from './tutorialNarration';
import type { TutorialConfig, TutorialStep } from './tutorialTypes';
import './tutorials.css';
import { trackUsage } from '../usage/usageTracker';
import { DEFAULT_OPTIONS_SECTION, type OptionsSectionId } from '../settings/optionsSections';

type TutorialContextValue = {
  activeTutorialId: string | null;
  completedTutorials: Set<string>;
  dismissNotice: () => void;
  getTutorialsForView: (view: AppView) => TutorialConfig[];
  isTutorialAllowed: (id: string) => boolean;
  notice: string;
  // Inicia o tour assim que a tela dele estiver ativa e com a primeira área na página (usado pela biblioteca,
  // que navega até a tela antes de pedir o tour).
  queueTutorial: (id: string) => void;
  startTutorial: (id: string) => void;
};

const QUEUED_TUTORIAL_TIMEOUT_MS = 8000;
// Tela ainda carregando quando o tutorial é pedido: espera a área aparecer antes de encerrar a missão.
const MISSING_TARGET_TIMEOUT_MS = 4000;

// Seção de Opções aberta agora (sem ?aba=, Configurações). Só para decidir se é preciso trocar; a página valida o perfil.
function resolveSectionFromUrl() {
  return new URLSearchParams(window.location.search).get('aba') ?? DEFAULT_OPTIONS_SECTION;
}

function findMissingStep(tutorial: TutorialConfig) {
  return (tutorial.preflightAllTargets ? tutorial.steps : tutorial.steps.slice(0, 1))
    .find((step) => !document.querySelector(step.target));
}

const TutorialContext = createContext<TutorialContextValue | null>(null);

type Props = {
  activeView: TutorialConfig['view'];
  allowedTutorialIds: TutorialId[];
  children: ReactNode;
  // Abre a seção de Opções de um tutorial (settingsSection) antes de começar, quando outra está aberta.
  onOpenSettingsSection?: (section: OptionsSectionId) => void;
};

function addButton(container: HTMLElement, label: string, onClick: () => void, pressed?: boolean) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'tutorial-control-button';
  button.textContent = label;
  button.setAttribute('aria-label', label);
  if (pressed != null) button.setAttribute('aria-pressed', String(pressed));
  button.addEventListener('click', onClick);
  container.appendChild(button);
  return button;
}

function supportsReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

type DriverFactory = typeof import('driver.js')['driver'];
type TutorialRegistry = typeof import('./tutorialRegistry');
let driverLoader: Promise<DriverFactory> | null = null;
let registryLoader: Promise<TutorialRegistry> | null = null;

// #412: as configurações das missões carregam logo após a montagem, fora do bundle inicial.
function loadRegistry() {
  registryLoader ??= import('./tutorialRegistry')
    .catch((error: unknown) => { registryLoader = null; throw error; });
  return registryLoader;
}

// #412: o driver.js (e o CSS dele) só carrega quando um tutorial é iniciado; fora do bundle inicial.
function loadDriver() {
  driverLoader ??= Promise.all([import('driver.js'), import('driver.js/dist/driver.css')])
    .then(([module]) => module.driver)
    .catch((error: unknown) => { driverLoader = null; throw error; });
  return driverLoader;
}

function emitTutorialEvent(name: string, detail: Record<string, unknown>) {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

export function TutorialProvider({ activeView, allowedTutorialIds, children, onOpenSettingsSection }: Props) {
  const driverRef = useRef<Driver | null>(null);
  const voiceEnabledRef = useRef(isTutorialNarrationEnabled());
  const activeStepRef = useRef<TutorialStep | null>(null);
  const audioPlayerRef = useRef<TutorialAudioPlayer | null>(null);
  const completingRef = useRef(false);
  const missingTargetRef = useRef(false);
  // Cada pedido de tutorial ganha um número; o carregamento do driver.js descarta pedidos superados.
  const startAttemptRef = useRef(0);
  const [registry, setRegistry] = useState<TutorialRegistry | null>(null);
  useEffect(() => {
    let mounted = true;
    loadRegistry().then((loaded) => { if (mounted) setRegistry(loaded); }, () => undefined);
    return () => { mounted = false; };
  }, []);
  const [activeTutorialId, setActiveTutorialId] = useState<string | null>(null);
  const [completedTutorials, setCompletedTutorials] = useState(() => getCompletedTutorials());
  const [notice, setNotice] = useState('');
  const [queuedTutorialId, setQueuedTutorialId] = useState<string | null>(null);
  const [activeStepId, setActiveStepId] = useState('');
  const [audioState, setAudioState] = useState<TutorialAudioState>('idle');
  const audioStateRef = useRef<TutorialAudioState>('idle');
  const updateAudioState = useCallback((state: TutorialAudioState) => {
    audioStateRef.current = state;
    setAudioState(state);
  }, []);

  // #292: o player nasce na montagem (efeito), não durante a renderização. Tutoriais só começam por clique,
  // depois da montagem; o construtor é barato (o <audio> só é criado no play).
  useEffect(() => {
    if (audioPlayerRef.current === null && typeof Audio !== 'undefined') audioPlayerRef.current = new TutorialAudioPlayer(updateAudioState);
  }, [updateAudioState]);

  const stop = useCallback(() => {
    startAttemptRef.current += 1;
    audioPlayerRef.current?.stop();
    stopTutorialNarration();
    driverRef.current?.destroy();
    driverRef.current = null;
  }, []);

  useEffect(() => () => stop(), [stop]);

  // Saiu da tela enquanto o tutorial ainda esperava a área aparecer: desiste em silêncio.
  useEffect(() => () => { startAttemptRef.current += 1; }, [activeView]);

  useEffect(() => {
    if (activeTutorialId && registry?.getTutorial(activeTutorialId)?.view !== activeView) stop();
  }, [activeTutorialId, activeView, registry, stop]);

  useEffect(() => {
    if (!activeTutorialId) return;
    const eventName = audioState === 'finished' ? 'tutorial:audio-ended' : `tutorial:audio-${audioState}`;
    emitTutorialEvent(eventName, { tutorialId: activeTutorialId, stepId: activeStepId, state: audioState });
  }, [activeStepId, activeTutorialId, audioState]);

  const playStepNarration = useCallback((step: TutorialStep, tutorial: TutorialConfig) => {
    const narration = getTutorialNarration(step);
    audioPlayerRef.current?.stop();
    stopTutorialNarration();
    if (!voiceEnabledRef.current) { updateAudioState('disabled'); return; }
    if (narration.audio && audioPlayerRef.current) {
      void audioPlayerRef.current.play(`${narration.audio}?v=${tutorial.version ?? 1}`).catch(() => {
        console.warn(`[tutorial] Áudio estático indisponível em ${narration.audio}; usando Web Speech como fallback.`);
        speakTutorialNarration(narration.text);
      });
      const index = tutorial.steps.findIndex((candidate) => candidate.id === step.id);
      const next = tutorial.steps[index + 1];
      if (next) {
        const nextAudio = getTutorialNarration(next).audio;
        if (nextAudio) audioPlayerRef.current.preload(`${nextAudio}?v=${tutorial.version ?? 1}`);
      }
      return;
    }
    updateAudioState(speakTutorialNarration(narration.text) ? 'playing' : 'error');
  }, [updateAudioState]);

  const renderExtraControls = useCallback((popover: PopoverDOM, tutorial: TutorialConfig) => {
    const step = activeStepRef.current;
    if (!step) return;

    popover.closeButton.setAttribute('aria-label', 'Sair do tutorial');
    popover.previousButton.setAttribute('aria-label', 'Voltar para a etapa anterior');
    popover.nextButton.setAttribute('aria-label', step.id === tutorial.steps.at(-1)?.id ? 'Concluir tutorial' : 'Continuar tutorial');

    const existing = popover.wrapper.querySelector('.tutorial-extra-controls');
    existing?.remove();
    const controls = document.createElement('section');
    controls.className = 'tutorial-extra-controls';
    controls.setAttribute('aria-label', 'Controles da narração');

    const voiceButton = addButton(
      controls,
      audioStateRef.current === 'paused' ? 'Continuar narração' : 'Pausar narração',
      () => {
        if (audioStateRef.current === 'paused') {
          void audioPlayerRef.current?.resume();
          resumeTutorialNarration();
          voiceButton.textContent = 'Pausar narração';
        } else {
          audioPlayerRef.current?.pause();
          pauseTutorialNarration();
          updateAudioState('paused');
          voiceButton.textContent = 'Continuar narração';
        }
        voiceButton.setAttribute('aria-label', voiceButton.textContent);
        voiceButton.setAttribute('aria-pressed', String(voiceButton.textContent === 'Pausar narração'));
      },
      voiceEnabledRef.current,
    );
    addButton(controls, 'Repetir narração', () => {
      voiceEnabledRef.current = true;
      setTutorialNarrationEnabled(true);
      voiceButton.textContent = 'Pausar narração';
      voiceButton.setAttribute('aria-label', 'Pausar narração');
      voiceButton.setAttribute('aria-pressed', 'true');
      const narration = getTutorialNarration(step);
      if (narration.audio && audioPlayerRef.current) void audioPlayerRef.current.replay().catch(() => speakTutorialNarration(narration.text));
      else speakTutorialNarration(narration.text);
    });
    const toggleButton = addButton(controls, voiceEnabledRef.current ? 'Desativar narração' : 'Ativar narração', () => {
      voiceEnabledRef.current = !voiceEnabledRef.current;
      setTutorialNarrationEnabled(voiceEnabledRef.current);
      toggleButton.textContent = voiceEnabledRef.current ? 'Desativar narração' : 'Ativar narração';
      toggleButton.setAttribute('aria-label', toggleButton.textContent);
      toggleButton.setAttribute('aria-pressed', String(voiceEnabledRef.current));
      voiceButton.disabled = !voiceEnabledRef.current;
      if (voiceEnabledRef.current) playStepNarration(step, tutorial);
      else { audioPlayerRef.current?.stop(); stopTutorialNarration(); updateAudioState('disabled'); }
    }, voiceEnabledRef.current);
    voiceButton.disabled = !voiceEnabledRef.current;

    const preference = document.createElement('label');
    preference.className = 'tutorial-hide-preference';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = isTutorialHidden(tutorial.id);
    checkbox.setAttribute('aria-label', 'Não mostrar este tutorial novamente');
    checkbox.addEventListener('change', () => setTutorialHidden(tutorial.id, checkbox.checked));
    preference.append(checkbox, document.createTextNode('Não mostrar novamente'));
    controls.appendChild(preference);
    popover.footer.before(controls);
  }, [playStepNarration, updateAudioState]);

  const runTutorial = useCallback((driver: DriverFactory, tutorials: TutorialRegistry, id: string) => {
    const tutorial = tutorials.getTutorial(id);
    if (!tutorial || !allowedTutorialIds.some((allowedId) => allowedId === id) || tutorial.view !== activeView) {
      setNotice('Este tutorial não está disponível para o perfil ou para a tela atual.');
      return;
    }
    const missingStep = findMissingStep(tutorial);
    if (missingStep || tutorial.steps.length === 0) {
      setNotice(`Não encontramos a área “${missingStep?.title ?? 'inicial'}” nesta tela. A missão foi encerrada com segurança.`);
      return;
    }

    stop();
    setNotice('');
    setActiveTutorialId(id);
    emitTutorialEvent('tutorial:start', { tutorialId: id });
    completingRef.current = false;
    missingTargetRef.current = false;
    voiceEnabledRef.current = isTutorialNarrationEnabled();
    const reducedMotion = supportsReducedMotion();
    const handleTutorialKeyDown = (event: KeyboardEvent) => {
      const activeDriver = driverRef.current;
      const activeStep = activeStepRef.current;
      if (!activeDriver?.isActive() || !activeStep || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        activeDriver.destroy();
      } else if (event.key === 'ArrowLeft' && activeDriver.hasPreviousStep()) {
        event.preventDefault();
        activeDriver.movePrevious();
      } else if (event.key === 'ArrowRight' && activeStep.action === 'continue') {
        event.preventDefault();
        if (activeDriver.hasNextStep()) activeDriver.moveNext();
        else {
          completingRef.current = true;
          activeDriver.destroy();
        }
      }
    };
    document.addEventListener('keydown', handleTutorialKeyDown);
    // O driver.js só acompanha a rolagem da página; dentro de janelas e painéis o destaque ficaria na posição antiga.
    const handleInnerScroll = (event: Event) => {
      if (event.target !== document && driverRef.current?.isActive()) driverRef.current.refresh();
    };
    document.addEventListener('scroll', handleInnerScroll, true);
    const tutorialDriver = driver({
      animate: false,
      smoothScroll: !reducedMotion,
      allowClose: true,
      allowScroll: true,
      allowKeyboardControl: false,
      overlayClickBehavior: () => undefined,
      overlayColor: '#0f172a',
      overlayOpacity: 0.76,
      stagePadding: 8,
      stageRadius: 12,
      popoverClass: 'tutorial-mission-popover',
      showProgress: true,
      progressText: 'Etapa {{current}} de {{total}}',
      nextBtnText: 'Continuar',
      prevBtnText: 'Voltar',
      doneBtnText: 'Concluir',
      onHighlightStarted: (element, driveStep, options) => {
        const step = driveStep.data?.tutorialStep as TutorialStep | undefined;
        activeStepRef.current = step ?? null;
        setActiveStepId(step?.id ?? '');
        if (step) emitTutorialEvent('tutorial:step-change', { tutorialId: tutorial.id, stepId: step.id });
        document.querySelectorAll('.tutorial-target-action').forEach((target) => target.classList.remove('tutorial-target-action'));
        if (!element || !step) {
          missingTargetRef.current = true;
          window.setTimeout(() => options.driver.destroy(), 0);
          return;
        }
        // Reveal filter fields only when their tutorial step is explicitly reached.
        let filters = element.closest<HTMLDetailsElement>('details.billing-filters-accordion');
        while (filters) {
          filters.open = true;
          filters = filters.parentElement?.closest<HTMLDetailsElement>('details.billing-filters-accordion') ?? null;
        }
        // Painéis de filtro controlados por botão (Faturamento, Relatórios): abre pelo próprio botão e reposiciona.
        const hiddenPanel = element.closest<HTMLElement>('[hidden][id]');
        const panelToggle = hiddenPanel
          ? document.querySelector<HTMLElement>(`[aria-controls="${hiddenPanel.id}"][aria-expanded="false"]`)
          : null;
        if (panelToggle) {
          panelToggle.click();
          window.setTimeout(() => options.driver.refresh(), 60);
        }
        // Áreas que se alternam no celular (lista e detalhe): abre a que está escondida pelo botão dela.
        const tourName = element.getAttribute('data-tour');
        if (tourName && element.getClientRects().length === 0) {
          document.querySelector<HTMLElement>(`[data-tour-opens="${tourName}"]`)?.click();
          window.setTimeout(() => options.driver.refresh(), 60);
        }
        if (step.action === 'click') element.classList.add('tutorial-target-action');
        playStepNarration(step, tutorial);
      },
      // O selo "Clique aqui" alarga o botão depois da primeira medição: reposiciona o balão.
      onHighlighted: (_element, _step, options) => options.driver.refresh(),
      onPopoverRender: (popover) => renderExtraControls(popover, tutorial),
      onDoneClick: (_element, _step, options) => {
        completingRef.current = true;
        options.driver.destroy();
      },
      onDestroyed: () => {
        document.removeEventListener('keydown', handleTutorialKeyDown);
        document.removeEventListener('scroll', handleInnerScroll, true);
        stopTutorialNarration();
        audioPlayerRef.current?.stop();
        setActiveStepId('');
        document.querySelectorAll('.tutorial-target-action').forEach((target) => target.classList.remove('tutorial-target-action'));
        driverRef.current = null;
        setActiveTutorialId(null);
        if (missingTargetRef.current) {
          setNotice('Um elemento necessário não está disponível. A missão foi encerrada sem afetar a aplicação.');
        } else if (completingRef.current) {
          markTutorialCompleted(tutorial.id);
          setCompletedTutorials(getCompletedTutorials());
          setNotice(`Missão concluída! Você finalizou “${tutorial.title}”.`);
          emitTutorialEvent('tutorial:complete', { tutorialId: tutorial.id });
        } else {
          emitTutorialEvent('tutorial:exit', { tutorialId: tutorial.id });
        }
      },
      steps: tutorial.steps.map((step) => ({
        element: step.target,
        advanceOnClick: step.action === 'click',
        disableActiveInteraction: false,
        waitForElement: step.waitMs ?? 1500,
        data: { tutorialStep: step },
        popover: {
          title: step.title,
          description: `<span class="tutorial-objective-label">Objetivo</span><p>${step.objective}</p><span class="tutorial-action-hint">${step.action === 'click' ? 'Ação necessária: clique na área destacada.' : 'Etapa informativa.'}</span>`,
          side: step.side,
          align: step.align,
          showButtons: step.action === 'click' ? ['previous', 'close'] : ['next', 'previous', 'close'],
        },
      })),
    });
    driverRef.current = tutorialDriver;
    tutorialDriver.drive();
  }, [activeView, allowedTutorialIds, playStepNarration, renderExtraControls, stop]);

  const startTutorial = useCallback((id: string) => {
    trackUsage('acao:tutorial-iniciado');
    const attempt = ++startAttemptRef.current;
    Promise.all([loadDriver(), loadRegistry()]).then(
      ([driver, tutorials]) => {
        const startedAt = Date.now();
        const requested = tutorials.getTutorial(id);
        if (requested?.settingsSection && requested.view === activeView
          && resolveSectionFromUrl() !== requested.settingsSection) onOpenSettingsSection?.(requested.settingsSection);
        const runWhenReady = () => {
          if (attempt !== startAttemptRef.current) return;
          const tutorial = tutorials.getTutorial(id);
          const loading = tutorial?.view === activeView && findMissingStep(tutorial) != null;
          if (loading && Date.now() - startedAt < MISSING_TARGET_TIMEOUT_MS) window.setTimeout(runWhenReady, 100);
          else runTutorial(driver, tutorials, id);
        };
        runWhenReady();
      },
      () => { if (attempt === startAttemptRef.current) setNotice('Não foi possível carregar o tutorial. Verifique a conexão e tente novamente.'); },
    );
  }, [activeView, onOpenSettingsSection, runTutorial]);

  useEffect(() => {
    const tutorial = queuedTutorialId ? registry?.getTutorial(queuedTutorialId) ?? null : null;
    if (!queuedTutorialId || !tutorial || tutorial.view !== activeView) return undefined;
    const firstTarget = tutorial.steps[0]?.target;
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const ready = firstTarget != null && document.querySelector(firstTarget) != null;
      if (!ready && Date.now() - startedAt < QUEUED_TUTORIAL_TIMEOUT_MS) return;
      window.clearInterval(timer);
      setQueuedTutorialId(null);
      startTutorial(queuedTutorialId);
    }, 150);
    return () => window.clearInterval(timer);
  }, [activeView, queuedTutorialId, registry, startTutorial]);

  const value = useMemo<TutorialContextValue>(() => ({
    activeTutorialId,
    completedTutorials,
    dismissNotice: () => setNotice(''),
    getTutorialsForView: (view) => (registry ? Object.values(registry.TUTORIALS) : [])
      .filter((tutorial) => tutorial.view === view && allowedTutorialIds.some((id) => id === tutorial.id)),
    isTutorialAllowed: (id) => allowedTutorialIds.some((allowedId) => allowedId === id),
    notice,
    queueTutorial: setQueuedTutorialId,
    startTutorial,
  }), [activeTutorialId, allowedTutorialIds, completedTutorials, notice, registry, startTutorial]);

  return (
    <TutorialContext.Provider value={value}>
      {children}
      <span
        className="tutorial-runtime-state"
        data-tutorial-id={activeTutorialId ?? ''}
        data-tutorial-step={activeStepId}
        data-tutorial-audio-state={activeTutorialId ? audioState : 'idle'}
        aria-hidden="true"
      />
      {notice && (
        <div className="tutorial-notice" role="status" aria-live="polite">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} aria-label="Fechar mensagem do tutorial">Fechar</button>
        </div>
      )}
    </TutorialContext.Provider>
  );
}

export function useTutorials() {
  const context = useContext(TutorialContext);
  if (!context) throw new Error('useTutorials deve ser usado dentro de TutorialProvider.');
  return context;
}
