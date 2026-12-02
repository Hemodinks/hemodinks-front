import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Mail, RotateCw } from 'lucide-react';
import { privateErrorSummary } from '../../telemetryPrivacy';
import { reportError } from '../../errorReporting';
import { buildSupportMailto, createSupportCode, SUPPORT_EMAIL, SUPPORT_HOURS } from '../support';

type ErrorBoundaryProps = {
  children: ReactNode;
};

type ErrorBoundaryState = {
  hasError: boolean;
  supportCode: string;
};

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    supportCode: '',
  };

  static getDerivedStateFromError() {
    // Código aleatório: liga o que o usuário informa ao suporte ao registro na telemetria, sem expor o erro.
    return { hasError: true, supportCode: createSupportCode() };
  }

  componentDidCatch(error: Error, _info: ErrorInfo) {
    if (import.meta.env.DEV) console.error('[ErrorBoundary]', privateErrorSummary(error));
    reportError(error, 'error-boundary', this.state.supportCode);
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main className="error-boundary-shell" role="alert">
        <section className="error-boundary-panel">
          <AlertTriangle size={36} aria-hidden="true" />
          <div>
            <span className="eyebrow">Erro inesperado</span>
            <h1>Não foi possível continuar</h1>
            <p>Atualize a página para tentar novamente. O erro foi registrado para análise técnica.</p>
          </div>
          <p className="error-boundary-code">Código do erro: <strong>{this.state.supportCode}</strong></p>
          <div className="error-boundary-actions">
            <button type="button" className="primary-action" onClick={this.handleReload}>
              <RotateCw size={18} />
              Atualizar página
            </button>
            <a className="ghost-button error-boundary-support"
              href={buildSupportMailto({ screen: 'Erro inesperado', details: [`Código do erro: ${this.state.supportCode}`] })}>
              <Mail size={18} aria-hidden="true" />
              Falar com o suporte
            </a>
          </div>
          <p className="error-boundary-hint">Se o erro continuar, escreva para {SUPPORT_EMAIL} informando o código acima. {SUPPORT_HOURS}</p>
        </section>
      </main>
    );
  }
}
