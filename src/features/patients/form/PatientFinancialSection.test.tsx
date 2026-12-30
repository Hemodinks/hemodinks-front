import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect, useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getMotivosGlosa } from '../../../services';
import type { PacienteFormData } from '../../../types';
import { emptyPacienteForm } from '../patientUtils';
import { PatientFinancialSection } from './PatientFinancialSection';

vi.mock('../../../services', () => ({ getMotivosGlosa: vi.fn() }));

const changes = vi.fn<(data: PacienteFormData) => void>();
const latest = () => changes.mock.calls.at(-1)![0];
function Harness({ initial = emptyPacienteForm, token = 't' }: { initial?: PacienteFormData; token?: string }) {
  const [formData, setFormData] = useState<PacienteFormData>(initial);
  useEffect(() => { changes(formData); }, [formData]);
  return <PatientFinancialSection formData={formData} setFormData={setFormData} estimatedValue={0} sessionToken={token} />;
}
const renderSection = (props: { initial?: PacienteFormData; token?: string } = {}) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Harness {...props} /></QueryClientProvider>);

describe('PatientFinancialSection — motivo da glosa (#517)', () => {
  beforeEach(() => {
    vi.mocked(getMotivosGlosa).mockReset();
    vi.mocked(getMotivosGlosa).mockResolvedValue([{ id: 3, descricao: 'Documentação incompleta' }, { id: 9, descricao: 'Outro' }]);
  });

  it('escolhe da lista da clínica (guarda o id) e aceita texto novo (sem id)', async () => {
    const user = userEvent.setup();
    renderSection();
    const field = screen.getByRole('combobox', { name: 'Motivo da glosa' });
    expect(getMotivosGlosa).toHaveBeenCalledWith('t');

    await user.type(field, 'documentação incompleta');
    expect(latest().motivoGlosaId).toBe(3);

    await user.clear(field);
    await user.type(field, 'Falta de laudo');
    expect(latest()).toMatchObject({ motivoGlosaId: null, motivoGlosa: 'Falta de laudo' });
    expect(await screen.findByText('Novo motivo: será cadastrado ao salvar.')).toBeInTheDocument();
  });

  it('sem sessão não busca a lista; erro na lista avisa sem travar o campo', async () => {
    renderSection({ token: '' });
    expect(getMotivosGlosa).not.toHaveBeenCalled();
    expect(screen.getByRole('combobox', { name: 'Motivo da glosa' })).toHaveAttribute('placeholder', 'Digite o motivo da glosa');
  });

  it('mostra erro quando a lista falha', async () => {
    vi.mocked(getMotivosGlosa).mockRejectedValue(new Error('falhou'));
    renderSection();
    expect(await screen.findByText('Não foi possível carregar os motivos de glosa.')).toBeInTheDocument();
  });
});
