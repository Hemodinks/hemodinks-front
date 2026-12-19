import type { BillingRecord, BillingRegimeFilter, BillingStatusFilter, BillingSummary } from '../billing/billingTypes';
import type { MedicalGroup, Team } from '../../types';
import type { PagoXCombinadoItem } from '../../services';
import type { AgreedValueFilters } from '../billing/agreedValue';

export type ReportFilters = AgreedValueFilters & {
  tipoCirurgia?: import('../../shared/surgeryType').TipoCirurgia | '';
  statusCirurgia?: import('../../shared/surgeryStatus').StatusCirurgia | '';
  startDate: string;
  endDate: string;
  requestStartDate: string;
  requestEndDate: string;
  paymentStartDate: string;
  paymentEndDate: string;
  doctors: string[];
  teams: string[];
  medicalGroups: string[];
  hospitals: string[];
  convenios: string[];
  procedures: string[];
  opmeSuppliers: string[];
  status: BillingStatusFilter;
  regime: BillingRegimeFilter;
  onlyPendingItems: boolean;
};

export type ReportRecord = BillingRecord & {
  teamNames: string[];
  medicalGroupNames: string[];
  /** #541: ausente enquanto a cirurgia não é consolidada ou para quem não vê valores negociados. */
  agreed?: PagoXCombinadoItem;
};

export type ReportCatalogs = {
  medicalGroups: MedicalGroup[];
  teams: Team[];
  unavailableCatalogs: string[];
};

export type ReportData = ReportCatalogs & {
  records: BillingRecord[];
};

export type ReportSummary = BillingSummary;

export type ReportExportFormat = 'pdf' | 'xlsx';
export type ReportExportDetailLevel = 'synthetic' | 'complete';
