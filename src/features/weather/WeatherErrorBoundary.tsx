import { Component, type ErrorInfo, type ReactNode } from 'react';

// O clima é opcional: se o cartão (ou o carregamento dele sob demanda) falhar, ele some
// e o Painel continua, em vez de derrubar o app inteiro na tela de erro.
export class WeatherErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('Cartão de clima indisponível', error, info.componentStack);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
