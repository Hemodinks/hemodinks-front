import { describe, expect, it } from 'vitest';
import type { Paciente } from '../../types';
import { basePaciente } from '../../test/appTestData';
import { emptyPacienteForm, getPacienteFormData, toPacientePayload } from './patientUtils';

// #515: datas do recurso de glosa vão e voltam da API como yyyy-MM-dd e são sempre enviadas no update.
describe('recurso de glosa no cadastro do paciente', () => {
  it('carrega as datas do faturamento no formato do formulário', () => {
    const paciente: Paciente = {
      ...basePaciente,
      faturamento: { dataGlosa: '2026-12-01', prazoRecursoGlosa: '2026-12-31', dataEnvioRecursoGlosa: null } as Paciente['faturamento'],
    };

    const form = getPacienteFormData(paciente);

    expect([form.dataGlosa, form.prazoRecursoGlosa, form.dataEnvioRecursoGlosa]).toEqual(['01/12/2026', '31/12/2026', '']);
  });

  it('envia as três datas, com prazo futuro aceito e vazias como null', () => {
    const payload = toPacientePayload({
      ...emptyPacienteForm, nomePaciente: 'Maria', dataGlosa: '01/12/2026', prazoRecursoGlosa: '20/01/2099', dataEnvioRecursoGlosa: '',
    });

    expect(payload).toMatchObject({ dataGlosa: '2026-12-01', prazoRecursoGlosa: '2099-01-20', dataEnvioRecursoGlosa: null });
    expect(toPacientePayload({ ...emptyPacienteForm, nomePaciente: 'Maria' })).toMatchObject({
      dataGlosa: null, prazoRecursoGlosa: null, dataEnvioRecursoGlosa: null,
    });
  });
});
