import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Captions, Clock3, MousePointerClick, PlayCircle, Route, ShieldCheck } from 'lucide-react';
import { VIEW_PATHS } from '../../routes';
import { optionsSectionSearch } from '../settings/optionsSections';
import { getTutorial, type TutorialId } from './tutorialRegistry';
import { getTutorialNarration } from './tutorialNarration';
import { useTutorials } from './TutorialProvider';
import './tutorials-page.css';

type TutorialVideo = {
  slug: string;
  category: string;
  title: string;
  description: string;
  // Sem duração = só tour guiado (sem vídeo gravado): mostra o passo a passo no lugar do player.
  duration?: string;
  // Tour guiado do mesmo fluxo; também define quem vê o vídeo (mesma regra de perfil do tour).
  tourId: TutorialId | null;
  folder?: string;
  file?: string;
};

const TUTORIAL_VIDEOS: TutorialVideo[] = [
  { slug: 'login-clinica', category: 'Acesso', title: 'Seleção de clínica e entrada', description: 'Escolha o ambiente correto e faça uma autenticação segura.', duration: '0:47', tourId: null },
  { slug: 'usuarios-perfis', category: 'Acesso', title: 'Usuários e perfis de acesso', description: 'Cadastre uma conta e entenda seu perfil.', duration: '0:58', tourId: 'user-access' },
  { slug: 'cadastro-paciente', category: 'Pacientes', title: 'Cadastro de paciente', description: 'Abra e revise os campos essenciais de um cadastro.', duration: '1:00', tourId: 'patient-registration' },
  { slug: 'atendimento-cirurgia', category: 'Pacientes', title: 'Cadastro de atendimento e cirurgia', description: 'Associe datas, equipe e procedimentos ao atendimento.', duration: '1:03', tourId: 'surgery-registration' },
  { slug: 'pesquisa-inteligente', category: 'Pacientes', title: 'Pesquisa textual inteligente', description: 'Localize registros com diferentes termos de pesquisa.', duration: '0:40', tourId: 'full-text-search' },
  { slug: 'importar-pacientes', category: 'Pacientes', title: 'Importar pacientes por planilha', description: 'Traga vários pacientes de uma vez, com prévia antes de gravar.', tourId: 'patient-import' },
  { slug: 'repetir-cirurgia', category: 'Pacientes', title: 'Repetir cirurgia', description: 'Crie um cadastro a partir de outro e conheça os atalhos da ficha.', tourId: 'repeat-surgery' },
  { slug: 'recurso-glosa', category: 'Pacientes', title: 'Glosa e carta de recurso', description: 'Registre a glosa, gere a carta em PDF e marque o envio.', tourId: 'glosa-appeal' },
  { slug: 'gestao-faturamento', category: 'Faturamento', title: 'Gestão de faturamento', description: 'Consulte filtros, indicadores e registros financeiros.', duration: '1:06', tourId: 'billing-management' },
  { slug: 'relatorios', category: 'Faturamento', title: 'Relatórios — consulta analítica', description: 'Combine filtros e confira os resultados detalhados.', duration: '1:46', tourId: 'reports-analytics', folder: 'reports', file: 'tutorial-relatorios-narrado' },
  { slug: 'exportacao-relatorios', category: 'Faturamento', title: 'Exportação em PDF e planilha', description: 'Prepare a consulta e escolha o formato de exportação.', duration: '0:52', tourId: 'report-export' },
  { slug: 'a-receber', category: 'Faturamento', title: 'A receber', description: 'Veja quanto falta receber, há quanto tempo e quando deve entrar.', tourId: 'receivables' },
  { slug: 'extrato-medico', category: 'Faturamento', title: 'Extrato do médico', description: 'Veja o mês de um médico e baixe o extrato em PDF.', tourId: 'doctor-statement' },
  { slug: 'demonstrativo-convenio', category: 'Faturamento', title: 'Demonstrativo do convênio', description: 'Dê baixa em pagamentos e glosas a partir de um arquivo.', tourId: 'insurer-reconciliation' },
  { slug: 'pago-x-combinado', category: 'Faturamento', title: 'Pago x combinado', description: 'Confira se o convênio pagou o valor combinado.', tourId: 'agreed-values' },
  { slug: 'convenios-regras-precos', category: 'Faturamento', title: 'Convênios: regras e preços', description: 'Defina cálculo, prazo de glosa, preços e textos da carta em Opções.', tourId: 'insurer-rules' },
  { slug: 'painel-inicial', category: 'Clínica', title: 'Painel: números e pendências', description: 'Entenda os cartões, as pendências e os indicadores.', tourId: 'dashboard-overview' },
  { slug: 'regras-clinica', category: 'Clínica', title: 'Exigências da cirurgia e WhatsApp', description: 'Defina o que é obrigatório e os textos das mensagens.', tourId: 'clinic-rules' },
  { slug: 'agenda-notificacoes', category: 'Agenda', title: 'Agenda e notificações', description: 'Cadastre eventos e configure os avisos.', duration: '0:58', tourId: 'agenda-notifications' },
  { slug: 'cadastro-clinica', category: 'Plataforma', title: 'Cadastro de uma clínica', description: 'Configure identidade, plano e administrador inicial.', duration: '0:53', tourId: 'clinic-registration' },
  { slug: 'equipe-identificacao', category: 'Plataforma', title: 'Equipe e tipos de identificação', description: 'Entenda o acesso coletivo e os modos de identificação.', duration: '0:51', tourId: 'team-identification' },
  { slug: 'ajuda-atalhos', category: 'Acesso', title: 'Ajuda, busca rápida e suporte', description: 'Como usar, Ctrl+K, calculadora e falar com o suporte.', tourId: 'everyday-tools' },
  { slug: 'minha-conta', category: 'Acesso', title: 'Minha conta e preferências', description: 'Tema, cores, Painel e a segurança da sua conta.', tourId: 'my-account' },
  { slug: 'meu-cadastro', category: 'Acesso', title: 'Meu cadastro', description: 'Atualize a sua foto e os seus dados.', tourId: 'my-profile' },
  { slug: 'exportar-pacientes', category: 'Pacientes', title: 'Exportar pacientes', description: 'Lista ou ficha individual, em PDF ou planilha.', tourId: 'patient-export' },
  { slug: 'auditoria-pacientes', category: 'Pacientes', title: 'Auditoria de pacientes', description: 'Quem incluiu, alterou, inativou ou reativou.', tourId: 'patient-audit' },
  { slug: 'grupos-medicos', category: 'Clínica', title: 'Grupos médicos', description: 'Reúna médicos para avisá-los de uma vez pela agenda.', tourId: 'medical-groups' },
  { slug: 'agenda-calendario', category: 'Agenda', title: 'Eventos na sua agenda', description: 'Leve eventos ao Google Agenda ou ao celular.', tourId: 'agenda-calendar' },
  { slug: 'auditoria-configuracoes', category: 'Administração', title: 'Auditoria de configurações', description: 'Quem mudou tema, senha, e-mail ou duas etapas.', tourId: 'settings-audit' },
  { slug: 'monitoramento', category: 'Administração', title: 'Monitoramento de erros', description: 'Consulte e limpe os erros técnicos registrados.', tourId: 'monitoring' },
  { slug: 'eventos-seguranca', category: 'Administração', title: 'Eventos de segurança', description: 'Acompanhe tentativas de acesso recusadas.', tourId: 'security-events' },
  { slug: 'envios', category: 'Administração', title: 'Envios de e-mail e notificações', description: 'O que foi enviado, para quem, e reenvio de convite.', tourId: 'send-log' },
  { slug: 'sessoes-ativas', category: 'Plataforma', title: 'Sessões ativas', description: 'Veja quem está online em cada clínica.', tourId: 'active-sessions' },
  { slug: 'uso-sistema', category: 'Plataforma', title: 'Uso do sistema', description: 'Telas e funcionalidades mais e menos usadas.', tourId: 'system-usage' },
  { slug: 'troca-clinica', category: 'Plataforma', title: 'Troca de clínica', description: 'Alterne o contexto da sessão com segurança.', duration: '0:38', tourId: 'clinic-switch' },
];

const ALL_CATEGORIES = 'Todos';
const RATES = [['0.75', '0,75×'], ['1', 'Normal — 1×'], ['1.25', '1,25×'], ['1.5', '1,5×'], ['2', '2×']] as const;

const folderOf = (video: TutorialVideo) => `/tutorials/${video.folder ?? video.slug}`;
const sourceOf = (video: TutorialVideo) => `${folderOf(video)}/${video.file ?? `tutorial-${video.slug}-narrado`}.mp4`;
const posterOf = (video: TutorialVideo) => `${folderOf(video)}/poster.webp`;

// Biblioteca: galeria de cartões e um único player em destaque (antes 12 players na página, cada um baixando
// metadados). O tutorial escolhido fica no endereço (?tutorial=), e só aparecem os fluxos que o perfil pode usar.
export function TutorialsPage() {
  const { isTutorialAllowed, queueTutorial } = useTutorials();
  const location = useLocation();
  const navigate = useNavigate();
  const videos = TUTORIAL_VIDEOS.filter((video) => video.tourId === null || isTutorialAllowed(video.tourId));
  const categories = [ALL_CATEGORIES, ...new Set(videos.map((video) => video.category))];
  const [category, setCategory] = useState<string>(ALL_CATEGORIES);
  const [rate, setRate] = useState('1');
  const playerRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const requested = new URLSearchParams(location.search).get('tutorial');
  const selected = videos.find((video) => video.slug === requested) ?? videos[0];
  const shown = category === ALL_CATEGORIES ? videos : videos.filter((video) => video.category === category);

  useEffect(() => {
    const video = videoRef.current;
    if (video) { video.defaultPlaybackRate = Number(rate); video.playbackRate = Number(rate); }
  }, [rate, selected?.slug]);

  if (!selected) return null;
  const tour = selected.tourId ? getTutorial(selected.tourId) : null;
  const practicePath = tour && tour.view !== 'login' ? VIEW_PATHS[tour.view] : null;

  const choose = (slug: string) => {
    // Caminho explícito: o AppContent fica numa rota "*", e um destino só com "?" seria resolvido a partir de "/".
    navigate({ pathname: location.pathname, search: `?tutorial=${slug}` }, { replace: true });
    playerRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  };
  const practice = () => {
    if (!selected.tourId || !practicePath) return;
    queueTutorial(selected.tourId);
    // Tutoriais de Opções começam na própria seção (o submenu fica no menu principal, fechado no celular).
    navigate({ pathname: practicePath, search: tour?.settingsSection ? optionsSectionSearch(tour.settingsSection) : '' });
  };

  return (
    <section className="workspace tutorials-library" data-tour="tutorials-library" aria-labelledby="tutorials-title">
      <header className="tutorials-library-header">
        <div>
          <span className="eyebrow">Central de aprendizagem</span>
          <h2 id="tutorials-title">Tutoriais interativos</h2>
          <p>Assista às demonstrações e depois pratique o mesmo fluxo com o tour guiado, dentro do Hemodinks.</p>
        </div>
        <ul className="tutorials-library-facts" aria-label="Sobre os tutoriais">
          <li><PlayCircle aria-hidden="true" size={16} /><strong>{videos.length}</strong> {videos.length === 1 ? 'tutorial disponível' : 'tutoriais disponíveis'}</li>
          <li><Captions aria-hidden="true" size={16} />Legendas em português</li>
          <li><ShieldCheck aria-hidden="true" size={16} />Somente dados fictícios</li>
        </ul>
      </header>

      <article className="tutorial-player" ref={playerRef} aria-labelledby="tutorial-player-title">
        {tour && !selected.duration ? <ol className="tutorial-guide" aria-label={`Passo a passo: ${selected.title}`}>
          {tour.steps.map((step) => <li key={step.id}><strong>{step.title}</strong><span>{getTutorialNarration(step).text}</span></li>)}
        </ol> : <div className="tutorial-player-frame">
          {/* Legendas abertas: gravadas no próprio vídeo (ffmpeg subtitles=, scripts/tutorials); não há faixa <track>. */}
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <video key={selected.slug} ref={videoRef} controls preload="metadata" playsInline poster={posterOf(selected)}
            aria-label={`Tutorial: ${selected.title}`}
            onLoadedMetadata={(event) => { event.currentTarget.playbackRate = Number(rate); }}>
            {/* #308: so MP4 (H.264 + AAC), que toca em todos os navegadores atuais; WebM duplicava ~40 MB no deploy. */}
            <source src={sourceOf(selected)} type="video/mp4" />
            Seu navegador não oferece suporte à reprodução deste tutorial.
          </video>
        </div>}
        <div className="tutorial-player-info">
          <span className="eyebrow">{selected.category}</span>
          <h3 id="tutorial-player-title">{selected.title}</h3>
          <p>{selected.description}</p>
          <span className="tutorial-duration">{selected.duration ? <><Clock3 aria-hidden="true" size={15} />{selected.duration}</>
            : <><Route aria-hidden="true" size={15} />Guiado na tela, com narração</>}</span>
          {selected.duration && <label className="tutorial-playback-rate">
            <span>Velocidade do vídeo e da narração</span>
            <select value={rate} onChange={(event) => setRate(event.currentTarget.value)}>
              {RATES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>}
          {practicePath && (
            <button type="button" className="primary-action tutorial-practice" onClick={practice}
              aria-label={`Praticar no sistema: ${selected.title}`}>
              <MousePointerClick aria-hidden="true" size={17} />Praticar no sistema
            </button>
          )}
        </div>
      </article>

      <div className="tutorial-categories" role="group" aria-label="Filtrar tutoriais por categoria">
        {categories.map((item) => (
          <button key={item} type="button" aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>
        ))}
      </div>

      <ul className="tutorial-gallery" aria-label="Tutoriais">
        {shown.map((video) => (
          <li key={video.slug}>
            <button type="button" className="tutorial-gallery-card" aria-current={video.slug === selected.slug ? 'true' : undefined}
              onClick={() => choose(video.slug)}>
              <span className="tutorial-gallery-thumb">
                {video.duration ? <img src={posterOf(video)} alt="" loading="lazy" width={640} height={360} />
                  : <span className="tutorial-gallery-guide"><Route aria-hidden="true" size={38} /></span>}
                <span className="tutorial-gallery-duration">{video.duration ?? 'Guiado'}</span>
              </span>
              <span className="eyebrow">{video.category}</span>
              <strong>{video.title}</strong>
              <span className="tutorial-gallery-description">{video.description}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
