import { useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { MessageCircle, Phone, X } from 'lucide-react';
import { getMensagensWhatsapp, registrarWhatsappPaciente } from '../../../services';
import { Modal } from '../../../shared/components/Modal';
import { AlertMessage, Button, IconButton } from '../../../shared/components/ui';
import { queryKeys } from '../../../shared/queryKeys';
import { formatPhoneInput, getErrorMessage } from '../../../shared/utils/formatters';
import { WHATSAPP_MODELOS, formatarData, linkWhatsapp, preencherModelo, primeiroNome, telefoneWhatsapp, type WhatsappModelo } from './whatsappMessage';
import './patient-whatsapp.css';

export type WhatsappPaciente = { id: number; nomePaciente: string; telefone?: string | null; hospital?: string | null };
type Props = {
  token: string;
  paciente: WhatsappPaciente;
  /** Da agenda: data (yyyy-MM-dd) e hora (HH:mm) do evento. */
  inicial?: { modelo?: WhatsappModelo; data?: string; hora?: string };
  onClose: () => void;
};

// #417: abre o WhatsApp da própria pessoa (web ou app) com a mensagem preenchida. O texto só usa primeiro nome,
// data, hora e hospital; a API registra na trilha que o link foi gerado, sem o texto.
export function PatientWhatsappDialog({ token, paciente, inicial, onClose }: Props) {
  const titleId = useId();
  const descriptionId = useId();
  const [modelo, setModelo] = useState<WhatsappModelo>(inicial?.modelo ?? 'preOperatorio');
  const [data, setData] = useState(inicial?.data ?? '');
  const [hora, setHora] = useState(inicial?.hora ?? '');
  const [hospital, setHospital] = useState(paciente.hospital?.trim() ?? '');
  const [editado, setEditado] = useState<string | null>(null);
  const modelos = useQuery({ queryKey: queryKeys.mensagensWhatsapp(token), queryFn: () => getMensagensWhatsapp(token) });
  const numero = telefoneWhatsapp(paciente.telefone);
  const gerado = modelos.data ? preencherModelo(modelos.data[modelo], {
    primeiroNome: primeiroNome(paciente.nomePaciente), data: formatarData(data), hora, hospital,
  }) : '';
  const texto = editado ?? gerado;
  // Mudou modelo ou variável: o texto volta a ser o gerado.
  const change = <T,>(setter: (value: T) => void) => (value: T) => { setter(value); setEditado(null); };

  return createPortal(<Modal titleId={titleId} descriptionId={descriptionId} className="patient-whatsapp-modal" onClose={onClose}>
    <header className="patient-whatsapp-heading">
      <span className="patient-whatsapp-icon" aria-hidden="true"><MessageCircle size={20} /></span>
      <div className="patient-whatsapp-title">
        <h2 id={titleId}>Mensagem no WhatsApp</h2>
        <span className="patient-whatsapp-recipient">
          <span>{paciente.nomePaciente}</span>
          {numero && <span className="patient-whatsapp-phone"><Phone size={13} aria-hidden="true" />{formatPhoneInput(paciente.telefone ?? '')}</span>}
        </span>
      </div>
      <IconButton label="Fechar mensagem no WhatsApp" tone="muted" className="patient-whatsapp-close" onClick={onClose}><X size={20} aria-hidden="true" /></IconButton>
    </header>
    <div className="patient-whatsapp-body">
      <p id={descriptionId} className="patient-whatsapp-description">
        Abre o WhatsApp deste aparelho com o texto pronto para {primeiroNome(paciente.nomePaciente) || 'o paciente'}. Você confere e envia por lá.
        Sem diagnóstico, procedimento ou dados clínicos.
      </p>
      {!numero && <AlertMessage type="warning">Telefone do paciente ausente ou inválido. Atualize o cadastro para enviar pelo WhatsApp.</AlertMessage>}
      {modelos.isError && <AlertMessage type="error">{getErrorMessage(modelos.error)}</AlertMessage>}
      <div className="patient-whatsapp-fields">
        <label className="patient-whatsapp-model">Modelo
          <select value={modelo} onChange={event => change(setModelo)(event.target.value as WhatsappModelo)}>
            {WHATSAPP_MODELOS.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>
        <label>Data<input type="date" value={data} onChange={event => change(setData)(event.target.value)} /></label>
        <label>Hora<input type="time" value={hora} onChange={event => change(setHora)(event.target.value)} /></label>
        <label className="patient-whatsapp-hospital">Hospital<input type="text" maxLength={150} value={hospital} onChange={event => change(setHospital)(event.target.value)} /></label>
        <div className="patient-whatsapp-text">
          <label>Mensagem
            <textarea rows={6} maxLength={1500} value={texto} disabled={!modelos.data} onChange={event => setEditado(event.target.value)} />
          </label>
          <small className="patient-whatsapp-counter">{editado !== null ? 'Texto editado · ' : ''}{texto.length}/1500</small>
        </div>
      </div>
    </div>
    <footer className="patient-whatsapp-actions">
      <Button variant="ghost" onClick={onClose}>Cancelar</Button>
      {numero && texto.trim()
        ? <a className="primary-action patient-whatsapp-open" href={linkWhatsapp(numero, texto)} target="_blank" rel="noopener noreferrer"
          onClick={() => { void registrarWhatsappPaciente(token, paciente.id).catch(() => undefined); }}>
          <MessageCircle size={17} aria-hidden="true" />Abrir no WhatsApp
        </a>
        : <Button variant="primary" className="patient-whatsapp-open" disabled>Abrir no WhatsApp</Button>}
    </footer>
  </Modal>, document.body);
}
