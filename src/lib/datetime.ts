/**
 * Helpers de data/hora respeitando o fuso horário do household.
 * Uso recomendado para formatação visual de timestamps com hora (ex: "Pago em 16/04/2026 19:42").
 * Datas date-only (YYYY-MM-DD) NÃO devem usar este helper — formate direto.
 */

export const DEFAULT_TIMEZONE = 'America/Sao_Paulo';

export const TIMEZONE_OPTIONS: { value: string; label: string }[] = [
  { value: 'America/Sao_Paulo', label: 'Brasília (GMT-3)' },
  { value: 'America/Manaus', label: 'Manaus (GMT-4)' },
  { value: 'America/Rio_Branco', label: 'Rio Branco (GMT-5)' },
  { value: 'America/Noronha', label: 'Fernando de Noronha (GMT-2)' },
  { value: 'UTC', label: 'UTC (GMT+0)' },
  { value: 'America/New_York', label: 'New York (GMT-5/-4)' },
  { value: 'Europe/Lisbon', label: 'Lisboa (GMT+0/+1)' },
];

export function formatInTz(
  date: Date | string | number,
  tz: string = DEFAULT_TIMEZONE,
  options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }
): string {
  const d = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat('pt-BR', { ...options, timeZone: tz }).format(d);
}

export function formatDateOnlyInTz(
  date: Date | string | number,
  tz: string = DEFAULT_TIMEZONE
): string {
  return formatInTz(date, tz, { day: '2-digit', month: '2-digit', year: 'numeric' });
}
