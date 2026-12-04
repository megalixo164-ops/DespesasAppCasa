import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'Erro inesperado na aplicação.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught ErrorBoundary exception:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      let friendlyDetail = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed && parsed.error) {
          friendlyDetail = `${parsed.error} (Operação: ${parsed.operationType || 'desconhecida'}, Caminho: ${parsed.path || 'N/A'})`;
        }
      } catch {
        // Not a JSON string, keep original
      }

      return (
        <div className="min-h-screen bg-[#021551] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#1E2150] border border-cyan-400/20 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-400/30 flex items-center justify-center text-rose-300">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">Ops! Algo não saiu como esperado</h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Não foi possível concluir a sincronização de dados. Verifique sua conexão ou tente
              recarregar a página.
            </p>
            <div className="p-3 rounded-xl bg-[#091E6D]/80 border border-white/10 text-xs font-mono text-cyan-200 break-words">
              {friendlyDetail}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[48px] rounded-2xl bg-cyan-400 hover:bg-cyan-300 text-[#021551] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Recarregar CasaEmDia
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
