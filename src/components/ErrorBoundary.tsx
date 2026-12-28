import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || "Unexpected rendering error." };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("WeatherApp ErrorBoundary:", error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: "" });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="app-shell">
          <div className="app-container" style={{ paddingTop: "4rem", maxWidth: 560 }}>
            <div className="glass-card" style={{ textAlign: "center", padding: "2.5rem" }}>
              <AlertTriangle size={36} style={{ color: "var(--accent-warm)", marginBottom: "1rem" }} />
              <h1 style={{ margin: "0 0 0.5rem", fontSize: "1.4rem" }}>Something went wrong</h1>
              <p style={{ color: "var(--text-secondary)", margin: "0 0 1.5rem" }}>
                {this.state.message}
              </p>
              <button type="button" className="icon-btn" onClick={this.handleReset}>
                <RotateCcw size={15} />
                Try again
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
