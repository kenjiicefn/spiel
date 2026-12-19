import { t } from "../i18n";
import { Component, type ReactNode } from "react";

// Fängt Renderfehler einer Ansicht ab, damit nicht die ganze App weiß wird. Mit key=<Ansicht> zurücksetzen.
export class ErrorBoundary extends Component<{ children: ReactNode; label?: string }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  componentDidCatch(err: Error) { console.error(t("errorBoundary.ansicht_abgestuerzt"), err); }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div role="alert" className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center">
        <div className="text-fg font-semibold">{t("errorBoundary.diese_ansicht_ist_abgestuerzt")}</div>
        <div className="text-fg-muted text-sm max-w-md break-words">{this.state.err.message}</div>
        <button className="px-3 py-1.5 rounded-md bg-brand text-white text-sm" onClick={() => this.setState({ err: null })}>{t("commandPalette.erneut_versuchen")}</button>
      </div>
    );
  }
}
