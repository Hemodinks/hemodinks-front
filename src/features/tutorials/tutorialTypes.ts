import type { Alignment, Side } from 'driver.js';
import type { AppView } from '../../appTypes';
import type { OptionsSectionId } from '../settings/optionsSections';

export type TutorialStepAction = 'continue' | 'click';

export type TutorialNarration = {
  text: string;
  audio?: `/tutorials/audio/${string}.mp3`;
  ssml?: string;
  pronunciationKeys?: string[];
};

export type TutorialInteraction =
  | { type: 'click'; target: string }
  | { type: 'fill'; target: string; value: string }
  | { type: 'select'; target: string; value: string }
  | { type: 'wait'; target?: string }
  | { type: 'none' };

export type TutorialStep = {
  id: string;
  target: `[data-tour="${string}"]`;
  title: string;
  objective: string;
  narration: string | TutorialNarration;
  action: TutorialStepAction;
  interaction?: TutorialInteraction;
  side?: Side;
  align?: Alignment;
  // Área que só aparece depois de carregar dados (ex.: ficha aberta na etapa anterior). Padrão: 1,5 s.
  waitMs?: number;
};

export type TutorialConfig = {
  id: string;
  view: AppView | 'login';
  title: string;
  description: string;
  version?: number;
  preflightAllTargets?: boolean;
  // Tutoriais de Opções: a seção (?aba=) em que começam. O app abre a seção antes do primeiro passo.
  settingsSection?: OptionsSectionId;
  steps: TutorialStep[];
};
