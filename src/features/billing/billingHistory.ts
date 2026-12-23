import type { BillingRecord, BillingSummary } from './billingTypes';
import { summarizeBillingRecords } from './billingUtils';
import { getSurgeryStatus } from '../../shared/surgeryStatus';

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

export type BillingHistoryMonth = {
  month: number;
  name: string;
  records: BillingRecord[];
  summary: BillingSummary;
};

export type BillingHistoryYear = {
  year: number;
  records: BillingRecord[];
  summary: BillingSummary;
  months: BillingHistoryMonth[];
};

export type BillingQuarterHighlight = {
  quarter: number;
  months: BillingHistoryMonth[];
  highestMonth: BillingHistoryMonth;
  lowestMonth: BillingHistoryMonth;
  totalGrossAmount: number;
};

export type BillingHistoryMonthTone = 'highest' | 'lowest' | 'neutral';
export type BillingQuarterPerformanceTone = 'most-profitable' | 'least-profitable' | 'neutral' | 'partial';

// Trimestres ainda em andamento (o atual e os seguintes do ano corrente): ficam fora da comparação.
export function getPartialQuarters(year: number, today = new Date()) {
  if (year !== today.getFullYear()) return new Set<number>();
  const currentQuarter = Math.floor(today.getMonth() / 3) + 1;
  return new Set([1, 2, 3, 4].filter((quarter) => quarter >= currentQuarter));
}

// Meses decorridos do ano para a média mensal: ano corrente conta até o mês atual; anos anteriores, 12.
export function getElapsedMonths(year: number, today = new Date()) {
  if (year < today.getFullYear()) return 12;
  if (year > today.getFullYear()) return 0;
  return today.getMonth() + 1;
}

function getBillingHistoryDate(record: BillingRecord) {
  return record.attendanceDate;
}

function getYearAndMonth(record: BillingRecord) {
  const value = getBillingHistoryDate(record);
  const match = value?.match(/^(\d{4})-(\d{2})/);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isInteger(year) || month < 1 || month > 12) return null;

  return { year, month };
}

export function buildBillingHistory(records: BillingRecord[]) {
  const recordsByYear = new Map<number, BillingRecord[]>();
  const recordsWithoutAttendanceDate: BillingRecord[] = [];

  records.forEach((record) => {
    const period = getYearAndMonth(record);
    if (!period) {
      // Declinada não é cadastro a corrigir: a cirurgia não aconteceu e fica fora do histórico sem aviso.
      if (!record.paciente || getSurgeryStatus(record.paciente) !== 'Declinada') recordsWithoutAttendanceDate.push(record);
      return;
    }

    const yearRecords = recordsByYear.get(period.year) ?? [];
    yearRecords.push(record);
    recordsByYear.set(period.year, yearRecords);
  });

  const years = [...recordsByYear.entries()]
    .sort(([left], [right]) => right - left)
    .map<BillingHistoryYear>(([year, yearRecords]) => ({
      year,
      records: yearRecords,
      summary: summarizeBillingRecords(yearRecords),
      months: MONTH_NAMES.map((name, index) => {
        const month = index + 1;
        const monthRecords = yearRecords
          .filter((record) => getYearAndMonth(record)?.month === month)
          .sort((left, right) => (getBillingHistoryDate(right) ?? '').localeCompare(getBillingHistoryDate(left) ?? ''));

        return {
          month,
          name,
          records: monthRecords,
          summary: summarizeBillingRecords(monthRecords),
        };
      }),
    }));

  return { years, recordsWithoutAttendanceDate };
}

export function getBillingQuarterHighlights(year: BillingHistoryYear): BillingQuarterHighlight[] {
  return [0, 1, 2, 3].map((quarterIndex) => {
    const months = year.months.slice(quarterIndex * 3, quarterIndex * 3 + 3);
    const highestMonth = months.reduce((highest, month) => (
      month.summary.totalGrossAmount > highest.summary.totalGrossAmount
      || (month.summary.totalGrossAmount === highest.summary.totalGrossAmount
        && month.summary.totalRecords > highest.summary.totalRecords)
        ? month
        : highest
    ));
    const lowestMonth = months
      .filter((month) => month.month !== highestMonth.month)
      .reduce((lowest, month) => (
        month.summary.totalGrossAmount < lowest.summary.totalGrossAmount
        || (month.summary.totalGrossAmount === lowest.summary.totalGrossAmount
          && month.summary.totalRecords < lowest.summary.totalRecords)
          ? month
          : lowest
      ));

    return {
      quarter: quarterIndex + 1,
      months,
      highestMonth,
      lowestMonth,
      totalGrossAmount: months.reduce((total, month) => total + month.summary.totalGrossAmount, 0),
    };
  });
}

export function getBillingHistoryMonthTone(
  month: number,
  highlights: BillingQuarterHighlight[],
): BillingHistoryMonthTone {
  const quarter = highlights.find((item) => item.months.some((itemMonth) => itemMonth.month === month));
  if (!quarter) return 'neutral';

  const selectedMonth = quarter.months.find((item) => item.month === month);
  const amount = selectedMonth?.summary.totalGrossAmount ?? 0;
  if (amount <= 0) return 'neutral';

  const tiedMonths = quarter.months.filter((item) => item.summary.totalGrossAmount === amount);
  if (tiedMonths.length > 1) return 'neutral';

  const uniquePositiveMonths = quarter.months
    .filter((item) => item.summary.totalGrossAmount > 0)
    .filter((item, _index, months) => months.filter((candidate) => candidate.summary.totalGrossAmount === item.summary.totalGrossAmount).length === 1)
    .sort((left, right) => right.summary.totalGrossAmount - left.summary.totalGrossAmount || left.month - right.month);

  if (uniquePositiveMonths[0]?.month === month) return 'highest';
  if (uniquePositiveMonths.length > 1 && uniquePositiveMonths.at(-1)?.month === month) return 'lowest';
  return 'neutral';
}

// Só um trimestre "maior" e um "menor" entre os completos com faturamento (antes eram dois de cada, o que pintava
// todos os quatro). Empates e trimestres zerados ficam neutros; o trimestre em andamento aparece como parcial.
export function getBillingQuarterPerformanceTone(
  quarter: number,
  highlights: BillingQuarterHighlight[],
  partialQuarters: Set<number> = new Set(),
): BillingQuarterPerformanceTone {
  if (partialQuarters.has(quarter)) return 'partial';
  const positiveQuarters = highlights.filter((item) => item.totalGrossAmount > 0 && !partialQuarters.has(item.quarter));
  const uniquePositiveQuarters = positiveQuarters.filter((item) => (
    positiveQuarters.filter((candidate) => candidate.totalGrossAmount === item.totalGrossAmount).length === 1
  ));
  const rankedQuarters = uniquePositiveQuarters.sort((left, right) => right.totalGrossAmount - left.totalGrossAmount || left.quarter - right.quarter);
  if (rankedQuarters[0]?.quarter === quarter) return 'most-profitable';
  if (rankedQuarters.length > 1 && rankedQuarters.at(-1)?.quarter === quarter) return 'least-profitable';
  return 'neutral';
}
