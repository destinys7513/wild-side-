import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/** Evita que un fallo de render deje la web en blanco. */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[app] Error no controlado:", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="surface border border-white/10 rounded-2xl p-8 max-w-md text-center">
          <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-red-500/15 ring-1 ring-red-500/25 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6 text-red-400" />
          </div>
          <h1 className="text-white font-semibold text-lg mb-2">Algo se ha roto</h1>
          <p className="text-[#9FAEDC] text-sm mb-6">
            La página tuvo un error inesperado. Recarga para volver a intentarlo; tus datos siguen guardados.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary hover:bg-primary/90 text-white text-sm font-medium transition-colors"
            data-testid="error-boundary-reload"
          >
            <RotateCcw className="w-4 h-4" />
            Recargar la página
          </button>
        </div>
      </div>
    );
  }
}
