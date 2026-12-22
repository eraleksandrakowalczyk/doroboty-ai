import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { downloadText } from "@/lib/download";

type Failure = { message: string; address: string; time: string };

/** Replaces a blank page when a view fails to render. Details stay in this browser. */
export class ErrorScreen extends Component<
  { children: ReactNode; readSave: () => string | null },
  { failure: Failure | null }
> {
  state: { failure: Failure | null } = { failure: null };

  static getDerivedStateFromError(error: unknown) {
    return {
      failure: {
        message: error instanceof Error ? `${error.name}: ${error.message}` : "Nieznany błąd",
        address: window.location.hash || "#/",
        time: new Date().toISOString(),
      },
    };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error("View failed to render", error, info.componentStack);
  }

  render() {
    const { failure } = this.state;
    if (!failure) return this.props.children;
    const save = this.props.readSave();
    return (
      <main className="prototype-section max-w-4xl">
        <h1>Coś poszło nie tak</h1>
        <p className="my-5">
          Ten ekran przestał działać. Zmiany zapisane wcześniej nadal są w tej przeglądarce. Odśwież
          stronę, a jeśli to nie pomoże, wróć na stronę główną.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => window.location.reload()}>Odśwież stronę</Button>
          <Button
            variant="outline"
            onClick={() => {
              window.location.hash = "#/";
              window.location.reload();
            }}
          >
            Strona główna
          </Button>
          {save !== null && (
            <Button
              variant="outline"
              onClick={() => downloadText("doroboty-scenariusz.json", save)}
            >
              Pobierz zapisane dane
            </Button>
          )}
        </div>
        <section className="prototype-panel mt-6" aria-labelledby="error-details">
          <h2 id="error-details">Szczegóły dla osoby prowadzącej test</h2>
          <p className="my-4">Zrób zrzut tego ekranu i przekaż go osobie prowadzącej test.</p>
          <p className="break-words text-sm">
            {failure.message}
            <br />
            Ekran: {failure.address}
            <br />
            Czas: {failure.time}
          </p>
        </section>
      </main>
    );
  }
}
