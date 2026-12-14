import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Swords, AlertCircle, CheckCircle2, Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setPageMeta } from "@/lib/seo";
import { useAppAuth } from "@/contexts/AuthContext";

const fieldClass =
  "bg-[#080F2A] border-white/10 text-white placeholder:text-[#8593BF] focus:border-primary/50";

export default function ResetPassword() {
  const [, setLocation] = useLocation();
  const { updatePassword, isConfigured, isLoading, user } = useAppAuth();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [feedback, setFeedback] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setPageMeta(
      "Nueva contraseña – WR Hub",
      "Elige una contraseña nueva para tu cuenta de WR Hub."
    );
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (password.length < 8) {
      setFeedback({ kind: "error", text: "La contraseña debe tener al menos 8 caracteres." });
      return;
    }
    if (password !== confirmPassword) {
      setFeedback({ kind: "error", text: "Las contraseñas no coinciden." });
      return;
    }

    setLoading(true);
    try {
      const result = await updatePassword(password);
      if (!result.ok) {
        setFeedback({ kind: "error", text: result.error });
        return;
      }
      setFeedback({ kind: "success", text: result.message ?? "Contraseña actualizada." });
      setTimeout(() => setLocation("/perfil"), 1500);
    } finally {
      setLoading(false);
    }
  }

  if (!isLoading && !user) {
    return (
      <div className="min-h-screen pt-24 pb-16 flex items-center justify-center">
        <div className="w-full max-w-sm px-4 text-center">
          <div className="surface border border-white/10 rounded-2xl p-6">
            <AlertCircle className="w-8 h-8 text-yellow-400 mx-auto mb-3" />
            <h1 className="text-white font-bold mb-2">Enlace no válido o caducado</h1>
            <p className="text-[#9FAEDC] text-sm mb-4">
              Solicita un enlace nuevo desde la pantalla de inicio de sesión.
            </p>
            <Button onClick={() => setLocation("/login")} className="w-full bg-primary hover:bg-primary/90">
              Volver a iniciar sesión
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-16 flex items-center justify-center">
      <div className="w-full max-w-sm px-4">
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-primary flex items-center justify-center mx-auto mb-4">
            <Swords className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">Nueva contraseña</h1>
          <p className="text-[#9FAEDC] text-sm mt-1">Elige una contraseña para tu cuenta de Wild Side</p>
        </div>

        <div className="surface border border-white/10 rounded-2xl p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#B9C6EE] mb-1.5">Contraseña nueva</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#8E9DCB] absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
                  autoComplete="new-password"
                  className={`${fieldClass} pl-9`}
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#B9C6EE] mb-1.5">Repite la contraseña</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#8E9DCB] absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repite la contraseña"
                  autoComplete="new-password"
                  className={`${fieldClass} pl-9`}
                />
              </div>
            </div>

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
                <p className={`text-xs ${feedback.kind === "error" ? "text-red-400" : "text-green-400"}`}>
                  {feedback.text}
                </p>
              </div>
            )}

            <Button
              type="submit"
              disabled={loading || !isConfigured}
              className="w-full h-11 bg-primary hover:bg-primary/90 text-white font-semibold"
            >
              {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Guardar contraseña
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
