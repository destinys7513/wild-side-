import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import {
  Swords,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mail,
  Lock,
  User,
  LifeBuoy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { setPageMeta } from "@/lib/seo";
import { createSupportRequest } from "@/lib/auth";
import { useAppAuth } from "@/contexts/AuthContext";

type Mode = "login" | "register";
type Feedback = { kind: "error" | "success"; text: string } | null;

const fieldClass =
  "h-11 bg-[#0A1229]/80 border-white/10 text-white placeholder:text-[#8B99C6] focus-visible:border-[#8B9CD6]/45 focus-visible:ring-2 focus-visible:ring-[#8B9CD6]/15 transition-colors";

export default function Login() {
  const [, setLocation] = useLocation();
  const { user, isLoading, isConfigured, signIn, signUp, resetPassword } = useAppAuth();

  const [mode, setMode] = useState<Mode>("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [loading, setLoading] = useState(false);

  // Recuperación por email
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotFeedback, setForgotFeedback] = useState<Feedback>(null);
  const [forgotLoading, setForgotLoading] = useState(false);

  // Recuperación asistida por soporte
  const [supportOpen, setSupportOpen] = useState(false);
  const [support, setSupport] = useState({ username: "", email: "", message: "" });
  const [supportFeedback, setSupportFeedback] = useState<Feedback>(null);
  const [supportLoading, setSupportLoading] = useState(false);

  useEffect(() => {
    setPageMeta(
      "Iniciar Sesión – WR Hub | Accede a tu cuenta",
      "Inicia sesión o crea tu cuenta en WR Hub para acceder a estadísticas personales, historial de partidas y la tienda de recompensas."
    );
  }, []);

  useEffect(() => {
    if (!isLoading && user) setLocation("/perfil");
  }, [isLoading, user, setLocation]);

  function switchMode(next: Mode) {
    setMode(next);
    setFeedback(null);
    setPassword("");
    setConfirmPassword("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setLoading(true);

    try {
      if (mode === "login") {
        const result = await signIn(email, password);
        if (!result.ok) {
          setFeedback({ kind: "error", text: result.error });
          return;
        }
        setLocation("/perfil");
        return;
      }

      const result = await signUp({ username, email, password, confirmPassword });
      if (!result.ok) {
        setFeedback({ kind: "error", text: result.error });
        return;
      }

      setFeedback({ kind: "success", text: result.message ?? "Cuenta creada." });
      if (!result.needsConfirmation) {
        setLocation("/perfil");
        return;
      }

      // Pendiente de confirmar el email: limpiamos la contraseña y pasamos a login.
      setMode("login");
      setPassword("");
      setConfirmPassword("");
    } finally {
      setLoading(false);
    }
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault();
    setForgotFeedback(null);
    setForgotLoading(true);
    try {
      const result = await resetPassword(forgotEmail);
      setForgotFeedback(result.ok ? { kind: "success", text: result.message ?? "Enlace enviado." } : { kind: "error", text: result.error });
    } finally {
      setForgotLoading(false);
    }
  }

  async function handleSupport(e: React.FormEvent) {
    e.preventDefault();
    setSupportFeedback(null);
    setSupportLoading(true);
    try {
      const result = await createSupportRequest(support);
      setSupportFeedback(result.ok ? { kind: "success", text: result.message ?? "Solicitud enviada." } : { kind: "error", text: result.error });
      if (result.ok) setSupport({ username: "", email: "", message: "" });
    } finally {
      setSupportLoading(false);
    }
  }

  function openSupport() {
    setSupport((current) => ({
      username: current.username || username,
      email: current.email || email || forgotEmail,
      message: current.message,
    }));
    setSupportFeedback(null);
    setSupportOpen(true);
  }

  return (
    <div className="relative min-h-screen pt-24 pb-16 flex items-center justify-center overflow-hidden">
      <div className="aurora" aria-hidden="true"><span className="w-[30rem] h-[30rem] -top-32 -left-24 bg-[#5B3FA8]/40" /><span className="w-[26rem] h-[26rem] top-1/3 -right-28 bg-[#2C4CA6]/35 [animation-delay:-11s]" /></div>
      <div className="w-full max-w-md px-4">
        <div className="text-center mb-8">
          <div className="fade-up w-14 h-14 rounded-2xl bg-gradient-to-br from-[#6E4BC8] to-[#46379A] shadow-[0_14px_34px_-14px_rgba(110,75,200,0.95)] flex items-center justify-center mx-auto mb-4">
            <Swords className="w-7 h-7 text-white" />
          </div>
          <h1 className="h-display text-2xl font-bold text-white">WR Hub</h1>
          <p className="text-[#9FAEDC] text-sm mt-1">
            {mode === "login" ? "Entra en tu cuenta de WR Hub" : "Crea tu cuenta de WR Hub"}
          </p>
        </div>

        {!isConfigured && (
          <div className="mb-4 flex items-start gap-2 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
            <AlertCircle className="w-4 h-4 text-yellow-400 flex-none mt-0.5" />
            <p className="text-yellow-300/90 text-xs leading-relaxed">
              Las cuentas aún no están configuradas. Añade <code className="text-yellow-200">VITE_SUPABASE_URL</code> y{" "}
              <code className="text-yellow-200">VITE_SUPABASE_ANON_KEY</code> en <code className="text-yellow-200">.env.local</code> y
              reinicia el servidor.
            </p>
          </div>
        )}

        <div className="surface fade-up d1 rounded-3xl p-6">
          <div className="surface-quiet flex gap-1 rounded-xl p-1 mb-5">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`flex-1 py-2 rounded-md text-sm font-semibold transition-colors ${
                mode === "login" ? "bg-primary text-white" : "text-[#B9C6EE] hover:text-white"
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => switchMode("register")}
              className={`flex-1 py-2 rounded-md text-sm font-semibold transition-colors ${
                mode === "register" ? "bg-primary text-white" : "text-[#B9C6EE] hover:text-white"
              }`}
            >
              Crear cuenta
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label className="block text-sm font-medium text-[#B9C6EE] mb-1.5">Nombre de usuario</label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#8E9DCB] absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Ej: ShadowRift"
                    autoComplete="username"
                    className={`${fieldClass} pl-9`}
                  />
                </div>
                <p className="text-[#8E9DCB] text-xs mt-1">Así te verán el resto de miembros. No se puede repetir.</p>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-[#B9C6EE] mb-1.5">Correo electrónico</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#8E9DCB] absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tucorreo@ejemplo.com"
                  autoComplete="email"
                  className={`${fieldClass} pl-9`}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#B9C6EE] mb-1.5">Contraseña</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#8E9DCB] absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "register" ? "Mínimo 8 caracteres" : "Tu contraseña"}
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                  className={`${fieldClass} pl-9 pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  aria-label={showPass ? "Ocultar contraseña" : "Mostrar contraseña"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8E9DCB] hover:text-[#B9C6EE] transition-colors"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === "register" && (
              <div>
                <label className="block text-sm font-medium text-[#B9C6EE] mb-1.5">Repite la contraseña</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8E9DCB] absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    type={showPass ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repite tu contraseña"
                    autoComplete="new-password"
                    className={`${fieldClass} pl-9`}
                  />
                </div>
              </div>
            )}

            {feedback && (
              <div
                className={`flex items-start gap-2 p-3 rounded-lg border ${
                  feedback.kind === "error"
                    ? "bg-red-500/10 border-red-500/20"
                    : "bg-green-500/10 border-green-500/20"
                }`}
              >
                {feedback.kind === "error" ? (
                  <AlertCircle className="w-4 h-4 text-red-400 flex-none mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-green-400 flex-none mt-0.5" />
                )}
                <p className={`text-xs ${feedback.kind === "error" ? "text-red-400" : "text-green-400"}`}>{feedback.text}</p>
              </div>
            )}

            <Button
              type="submit"
              disabled={loading || !isConfigured}
              className="w-full h-11 bg-primary hover:bg-primary/90 text-white font-semibold shadow-[0_12px_30px_-14px_rgba(110,75,200,0.9)]"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Procesando...
                </>
              ) : mode === "login" ? (
                "Iniciar sesión"
              ) : (
                "Crear cuenta"
              )}
            </Button>
          </form>

          <div className="mt-4 space-y-2 text-center">
            <button
              type="button"
              onClick={() => {
                setForgotEmail(email);
                setForgotFeedback(null);
                setForgotOpen(true);
              }}
              className="py-2 text-[#9FAEDC] text-xs underline-offset-2 hover:text-[#B9C6EE] hover:underline md:py-0"
            >
              ¿Olvidaste tu contraseña?
            </button>
            <div className="text-[#8E9DCB] text-xs">
              ¿Sigues sin poder entrar?{" "}
              <button type="button" onClick={openSupport} className="py-2 text-primary hover:underline md:py-0">
                Habla con soporte
              </button>
            </div>
          </div>
        </div>

        <p className="text-center text-[#8593BF] text-xs mt-4">
          Tu sesión se mantiene iniciada en este dispositivo hasta que cierres sesión.
        </p>
      </div>

      {/* ── Recuperar contraseña ─────────────────────────────────────────── */}
      <Dialog open={forgotOpen} onOpenChange={setForgotOpen}>
        <DialogContent className="surface border-white/10 text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Recuperar contraseña</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleForgot} className="space-y-4">
            <p className="text-[#9FAEDC] text-sm">
              Escribe el email de tu cuenta y te enviaremos un enlace para elegir una contraseña nueva.
            </p>
            <Input
              type="email"
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              placeholder="tucorreo@ejemplo.com"
              className={fieldClass}
            />
            {forgotFeedback && (
              <p className={`text-xs ${forgotFeedback.kind === "error" ? "text-red-400" : "text-green-400"}`}>
                {forgotFeedback.text}
              </p>
            )}
            <Button type="submit" disabled={forgotLoading || !isConfigured} className="w-full bg-primary hover:bg-primary/90">
              {forgotLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Mail className="w-4 h-4 mr-2" />}
              Enviar enlace
            </Button>
            <button
              type="button"
              onClick={() => {
                setForgotOpen(false);
                openSupport();
              }}
              className="w-full text-xs text-[#9FAEDC] hover:text-[#B9C6EE] flex items-center justify-center gap-1.5"
            >
              <LifeBuoy className="w-3.5 h-3.5" />
              No tengo acceso a ese email: pedir ayuda al soporte
            </button>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Soporte ──────────────────────────────────────────────────────── */}
      <Dialog open={supportOpen} onOpenChange={setSupportOpen}>
        <DialogContent className="surface border-white/10 text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Contactar con soporte</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSupport} className="space-y-3">
            <p className="text-[#9FAEDC] text-sm">
              Cuéntanos tu caso y el administrador revisará tu cuenta y te enviará un enlace de recuperación.
            </p>
            <Input
              value={support.username}
              onChange={(e) => setSupport({ ...support, username: e.target.value })}
              placeholder="Tu nombre de usuario"
              className={fieldClass}
            />
            <Input
              type="email"
              value={support.email}
              onChange={(e) => setSupport({ ...support, email: e.target.value })}
              placeholder="Email de tu cuenta"
              className={fieldClass}
            />
            <textarea
              value={support.message}
              onChange={(e) => setSupport({ ...support, message: e.target.value })}
              placeholder="¿Qué te ocurre? (ej: he perdido el acceso al email de la cuenta)"
              rows={4}
              className="w-full rounded-md bg-[#080F2A] border border-white/10 text-white placeholder:text-[#8593BF] text-sm p-3 focus:border-primary/50 focus:outline-none"
            />
            {supportFeedback && (
              <p className={`text-xs ${supportFeedback.kind === "error" ? "text-red-400" : "text-green-400"}`}>
                {supportFeedback.text}
              </p>
            )}
            <Button type="submit" disabled={supportLoading || !isConfigured} className="w-full bg-primary hover:bg-primary/90">
              {supportLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <LifeBuoy className="w-4 h-4 mr-2" />}
              Enviar solicitud
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
