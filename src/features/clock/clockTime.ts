// Fusos do Brasil oferecidos em Opções. O horário de verão é uma chave manual (+1h): o Brasil não o adota desde 2019.
export const CLOCK_TIME_ZONES = [
  { id: 'America/Noronha', label: 'Fernando de Noronha (UTC−2)' },
  { id: 'America/Sao_Paulo', label: 'Brasília (UTC−3)' },
  { id: 'America/Manaus', label: 'Amazonas, Mato Grosso, Rondônia e Roraima (UTC−4)' },
  { id: 'America/Rio_Branco', label: 'Acre (UTC−5)' },
] as const;

export type ClockTimeZone = (typeof CLOCK_TIME_ZONES)[number]['id'];
export const DEFAULT_CLOCK_TIME_ZONE: ClockTimeZone = 'America/Sao_Paulo';
const HOUR_MS = 3_600_000;

// Estados que ficam na mesma hora de um dos fusos acima (o navegador informa o fuso da cidade).
const TIME_ZONE_ALIASES: Record<string, ClockTimeZone> = {
  'America/Araguaina': 'America/Sao_Paulo', 'America/Bahia': 'America/Sao_Paulo', 'America/Belem': 'America/Sao_Paulo',
  'America/Fortaleza': 'America/Sao_Paulo', 'America/Maceio': 'America/Sao_Paulo', 'America/Recife': 'America/Sao_Paulo',
  'America/Santarem': 'America/Sao_Paulo', 'America/Boa_Vista': 'America/Manaus', 'America/Campo_Grande': 'America/Manaus',
  'America/Cuiaba': 'America/Manaus', 'America/Porto_Velho': 'America/Manaus', 'America/Eirunepe': 'America/Rio_Branco',
};

export function isClockTimeZone(value: unknown): value is ClockTimeZone {
  return CLOCK_TIME_ZONES.some(zone => zone.id === value);
}

// Padrão: o fuso do navegador quando é do Brasil; senão, Brasília.
export function detectClockTimeZone(): ClockTimeZone {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (isClockTimeZone(zone)) return zone;
    return TIME_ZONE_ALIASES[zone] ?? DEFAULT_CLOCK_TIME_ZONE;
  } catch {
    return DEFAULT_CLOCK_TIME_ZONE;
  }
}

export function formatClock(date: Date, timeZone: ClockTimeZone, daylightSaving: boolean) {
  const shifted = new Date(date.getTime() + (daylightSaving ? HOUR_MS : 0));
  return new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone }).format(shifted);
}
