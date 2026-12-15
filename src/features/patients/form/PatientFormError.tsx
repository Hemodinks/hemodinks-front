import { useEffect, useRef } from 'react';
import { AlertMessage } from '../../../shared/components/ui';

// A mensagem fica no fim da ficha: leva a tela até ela, senão parece que nada aconteceu ao salvar.
export function PatientFormError({ message }: { message: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView?.({ block: 'center', behavior: 'instant' });
  }, [message]);

  return <div ref={ref}><AlertMessage type="error">{message}</AlertMessage></div>;
}
