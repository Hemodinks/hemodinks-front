export const LOGIN_PASSWORD = ['acesso', 'teste', 'ci'].join('-');

export function mockSessionToken(id: number) {
  const payload = { sid: `mock-session-${id}`, usuarioGlobalId: id, usuarioClinicaId: id,
    clinicaId: 1, clinicaSlug: 'clinica-hemodinks', exp: Math.floor(Date.now() / 1000) + 3600 };
  return `test.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.signature`;
}

export const session = {
  token: mockSessionToken(99),
  user: {
    id: 99,
    clinicaId: 1,
    clinicaSlug: 'clinica-hemodinks',
    nome: 'George Marcone',
    email: 'gmarcone@gmail.com',
    cpf: '00000000191',
    fotoPerfil: null,
    precisaTrocarSenha: false,
    perfilId: 1,
    perfilNome: 'Administrador',
  },
};

export const superAdminSession = {
  token: mockSessionToken(100),
  user: {
    id: 100,
    clinicaId: 1,
    clinicaSlug: 'clinica-hemodinks',
    nome: 'Super Administrador',
    email: 'superadmin@hemodinks.com',
    cpf: '39053344705',
    fotoPerfil: null,
    precisaTrocarSenha: false,
    perfilId: 5,
    perfilNome: 'SuperAdministrador',
  },
};

export const patientSession = {
  token: mockSessionToken(20),
  user: {
    id: 20,
    clinicaId: 1,
    clinicaSlug: 'clinica-hemodinks',
    nome: 'Paciente Hemodinks',
    email: 'paciente@hemodinks.com',
    cpf: '11144477735',
    fotoPerfil: null,
    precisaTrocarSenha: false,
    perfilId: 3,
    perfilNome: 'Pacientes',
  },
};

export const tutorialRecordingSession = {
  token: mockSessionToken(900),
  user: {
    id: 900,
    clinicaId: 1,
    clinicaSlug: 'clinica-hemodinks',
    nome: 'Usuário Fictício',
    email: 'tutorial@example.invalid',
    cpf: '00000000000',
    fotoPerfil: null,
    precisaTrocarSenha: false,
    perfilId: 1,
    perfilNome: 'Administrador',
  },
};

export const paciente = {
  id: 10,
  tipoCirurgia: 'Eletiva',
  userId: 20,
  data: '2026-06-01T00:00:00Z',
  dataAtendimento: '2026-06-01T00:00:00Z',
  nomePaciente: 'Paciente Hemodinks',
  hospitalId: 1,
  hospital: 'Santa Clara - Mater Dei',
  medicoUserId: 1,
  medico: 'Dra. Ana',
  convenioId: 7,
  convenio: 'Particular',
  cbhpmCodigo: '1.01.01.01-2',
  cbhpmPorte: '2B',
  procedimento: 'Consulta',
  procedimentos: [
    {
      cbhpmCodigo: '1.01.01.01-2',
      cbhpmPorte: '2B',
      procedimento: 'Consulta',
      valorReferencia: null,
      ordem: 1,
    },
  ],
  autorizacao: 'AUT-1',
  pagamento: 'Pix',
  repasseGlosa: 'Sem glosa',
  statusPago: true,
  cpf: '11144477735',
  email: 'paciente@hemodinks.com',
  telefone: '+5581998888888',
  fotoPerfil: null,
  dataNascimento: '1992-05-10T00:00:00Z',
  ativo: true,
  arquivosCount: 0,
  arquivos: [],
};

export const cbhpmItem = {
  id: 1,
  codigo: '1.01.01.01-2',
  porte: '2B',
  procedimento: 'Consulta',
  valorReferencia: 120,
};

export const opmeFornecedor = {
  idFornecedor: 1,
  fornecedor: 'Promedom',
};

export const user = {
  id: 1,
  nome: 'Ana Hemodinks',
  email: 'ana@hemodinks.com',
  telefone: '+5581999999999',
  cpf: '52998224725',
  crm: '12345',
  crmUf: 'PE',
  fotoPerfil: null,
  dataCadastro: '2026-06-01T00:00:00Z',
  dataNascimento: '1990-01-01T00:00:00Z',
  ativo: true,
  precisaTrocarSenha: false,
  perfilId: 2,
  perfilNome: 'Medicos',
  arquivosCount: 0,
  arquivos: [],
};

export const agendaEvent = {
  id: 30,
  userId: 99,
  medicalUserId: null,
  medicalUserName: null,
  title: 'Evento existente',
  description: 'Criado pelo mock',
  start: '2026-06-11T12:00:00.000Z',
  end: '2026-06-11T13:00:00.000Z',
  notifyMedicalProfile: false,
  notifyUser: true,
  reminderPeriodMinutes: 1440,
  isCompleted: false,
};
