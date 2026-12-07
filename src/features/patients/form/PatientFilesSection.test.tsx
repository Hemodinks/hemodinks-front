import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PatientFilesSection } from './PatientFilesSection';

const props = { formReadOnly: false, canEditPatients: true, editingPaciente: null, pendingFiles: [], inputKey: 0, sessionToken: 't',
  onFilesChange: vi.fn(), onRemovePending: vi.fn(), onDelete: vi.fn() };

function mockPointer(coarse: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: coarse && query === '(pointer: coarse)', media: query,
    addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn(), onchange: null, dispatchEvent: vi.fn() }));
}

describe('PatientFilesSection — câmera (#371)', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('mostra "Tirar foto" com a câmera traseira em tela de toque', () => {
    mockPointer(true);
    render(<PatientFilesSection {...props} />);
    const input = screen.getByLabelText('Tirar foto para anexar');
    expect(input).toHaveAttribute('capture', 'environment');
    expect(input).toHaveAttribute('accept', 'image/jpeg,image/png');
    expect(screen.getByText('Tirar foto')).toBeInTheDocument();
  });

  it('não mostra no computador nem sem permissão de edição', () => {
    mockPointer(false);
    const { unmount } = render(<PatientFilesSection {...props} />);
    expect(screen.queryByText('Tirar foto')).not.toBeInTheDocument();
    unmount();
    mockPointer(true);
    render(<PatientFilesSection {...props} formReadOnly />);
    expect(screen.queryByText('Tirar foto')).not.toBeInTheDocument();
  });
});
