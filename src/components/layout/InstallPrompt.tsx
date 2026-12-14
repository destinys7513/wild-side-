import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";

const DISMISS_KEY = "wr-hub-install-dismissed";

type PromptEvent = Event & { prompt: () => Promise<void> };

/**
 * Aviso para instalar la web como app. Solo aparece en móvil y solo una vez:
 * si la persona lo cierra, no vuelve a salir. En escritorio no se dibuja.
 */
export default function InstallPrompt() {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);
  const [promptEvent, setPromptEvent] = useState<PromptEvent | null>(null);
  const [esIOS, setEsIOS] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(min-width: 768px)").matches) return;
    if (window.matchMedia("(display-mode: standalone)").matches) return;
    if (localStorage.getItem(DISMISS_KEY)) return;

    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    setEsIOS(ios);

    function onPrompt(event: Event) {
      event.preventDefault();
      setPromptEvent(event as PromptEvent);
      setVisible(true);
    }

    window.addEventListener("beforeinstallprompt", onPrompt);

    // iPhone y iPad no avisan: se muestra la instrucción a los 4 segundos.
    const timer = ios ? window.setTimeout(() => setVisible(true), 4000) : undefined;

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  function cerrar() {
    localStorage.setItem(DISMISS_KEY, "1");
    setVisible(false);
  }

  async function instalar() {
    if (!promptEvent) return;
    await promptEvent.prompt();
    cerrar();
  }

  if (!visible) return null;

  return (
    <div
      data-testid="install-prompt"
      className="fixed inset-x-3 z-40 md:hidden"
      style={{ bottom: "calc(4.5rem + env(safe-area-inset-bottom))" }}
    >
      <div className="surface flex items-start gap-3 rounded-2xl border border-white/12 p-3 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)]">
        <span className="mt-0.5 flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-primary/20 text-primary">
          <Download className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">{t("install.title")}</p>
          <p className="mt-0.5 text-xs leading-snug text-[#9FAEDC]">
            {esIOS ? t("install.ios") : t("install.android")}
          </p>
          {!esIOS && promptEvent && (
            <button
              type="button"
              onClick={() => void instalar()}
              className="mt-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white"
            >
              {t("install.button")}
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={cerrar}
          aria-label={t("install.close")}
          className="flex h-8 w-8 flex-none items-center justify-center rounded-full text-[#9FAEDC] hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
