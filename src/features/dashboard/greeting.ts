import { useEffect, useState } from 'react';

// Saudação pelo horário local de quem acessa: 5h–11h59 bom dia, 12h–17h59 boa tarde, demais boa noite.
export function greetingFor(date: Date): 'Bom dia' | 'Boa tarde' | 'Boa noite' {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'Bom dia';
  if (hour >= 12 && hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

// Reavalia a cada minuto para acompanhar a virada do período com a tela aberta.
export function useGreeting() {
  const [greeting, setGreeting] = useState(() => greetingFor(new Date()));
  useEffect(() => {
    const timer = window.setInterval(() => setGreeting(greetingFor(new Date())), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return greeting;
}
