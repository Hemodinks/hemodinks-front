import { describe, expect, it } from 'vitest';
import type { Paciente } from '../../types';
import { buildGlosaDataChecklistItem } from './billingUtils';

const record = (faturamento: Record<string, unknown> | null, glosaAmount = 100) => ({
  paciente: { faturamento } as unknown as Paciente,
  glosaHasNumericValue: glosaAmount > 0,
  glosaAmount,
});

describe('pendência dos dados da glosa no checklist', () => {
  it('sem glosa não cria item', () => {
    expect(buildGlosaDataChecklistItem(record({}, 0))).toBeNull();
  });

  it('com glosa, lista cada campo em branco como pendência', () => {
    const item = buildGlosaDataChecklistItem(record({ dataGlosa: '2026-12-01', prazoRecursoGlosa: null, dataEnvioRecursoGlosa: '', motivoGlosa: '  ' }));
    expect(item).toMatchObject({ label: 'Dados da glosa', status: 'missing', value: 'Em branco: Prazo do recurso, Recurso enviado em, Motivo da glosa' });
  });

  it('com glosa e sem faturamento, todos os campos ficam pendentes', () => {
    expect(buildGlosaDataChecklistItem(record(null))?.value).toBe('Em branco: Data da glosa, Prazo do recurso, Recurso enviado em, Motivo da glosa');
  });

  it('com tudo preenchido o item fica ok', () => {
    const item = buildGlosaDataChecklistItem(record({ dataGlosa: '2026-12-01', prazoRecursoGlosa: '2026-12-31', dataEnvioRecursoGlosa: '2026-12-10', motivoGlosa: 'Outro' }));
    expect(item?.status).toBe('ok');
  });
});
