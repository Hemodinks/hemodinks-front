import type { UsageKey } from './usageService';

// Ponte entre os serviços e a contagem de uso (features/usage), sem import circular: o tracker se registra aqui e
// os serviços avisam quando um salvamento deu certo. Sem tracker registrado, nada acontece.
type UsageListener = (key: UsageKey) => void;

let listener: UsageListener | null = null;

export function setUsageSignalListener(next: UsageListener | null) {
  listener = next;
}

export function withUsageSignal<T>(request: Promise<T>, key: UsageKey): Promise<T> {
  return request.then((result) => {
    listener?.(key);
    return result;
  });
}
