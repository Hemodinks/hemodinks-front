import { lazy, Suspense } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthSession } from '../auth/useAuthSession';
import { LegalAcceptanceAction } from './LegalAcceptanceAction';
import { LegalFooter } from './LegalFooter';
import type { LegalDocument } from './legalDocuments';
import { useLegalAcceptance } from './useLegalAcceptance';
import './legal.css';

// #412: o texto integral dos documentos só carrega nas páginas públicas; fora do bundle inicial.
const PrivacyPolicyContent = lazy(() => import('./PrivacyPolicyContent').then(module => ({ default: module.PrivacyPolicyContent })));
const TermsOfUseContent = lazy(() => import('./TermsOfUseContent').then(module => ({ default: module.TermsOfUseContent })));

export function LegalDocumentPage({ document }: { document: LegalDocument }) {
  const navigate = useNavigate();
  const { session } = useAuthSession();
  const canAccept = Boolean(
    session && !session.user.precisaTrocarSenha && !session.user.precisaTrocarPin,
  );
  const legalAcceptance = useLegalAcceptance(canAccept ? session : null);

  const handleAccept = async () => {
    if (await legalAcceptance.accept()) navigate('/', { replace: true });
  };

  return (
    <main className="legal-page">
      {/* Documento longo com rolagem: focável para rolar pelo teclado (WCAG 2.1.1). */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <article key={document.slug} className="legal-document" tabIndex={0} aria-labelledby="legal-document-title">
        <Link className="legal-back-link" to="/"><ArrowLeft size={17} />Voltar ao acesso</Link>
        <header className="legal-document-header">
          <span className="eyebrow">HemoDinks</span>
          <h1 id="legal-document-title">{document.title}</h1>
        </header>

        <Suspense fallback={<p className="legal-document-loading" role="status">Carregando documento…</p>}>
          {document.slug === 'politica-de-privacidade'
            ? <PrivacyPolicyContent />
            : <TermsOfUseContent />}
        </Suspense>

        <LegalAcceptanceAction
          authenticated={canAccept}
          current={legalAcceptance.isCurrent}
          loading={canAccept && legalAcceptance.loading}
          accepting={legalAcceptance.accepting}
          error={canAccept ? legalAcceptance.error : ''}
          onAccept={handleAccept}
          onRetry={legalAcceptance.retry}
          showHeading
        />
      </article>
      <LegalFooter />
    </main>
  );
}
