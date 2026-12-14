import { Suspense, lazy } from "react";
import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import MobileTabBar from "@/components/layout/MobileTabBar";
import InstallPrompt from "@/components/layout/InstallPrompt";
import CommandPalette from "@/components/layout/CommandPalette";
import { RevealObserver, ScrollProgress } from "@/components/visual/Decor";
import { AuthProvider } from "@/contexts/AuthContext";
import { LanguageProvider } from "@/lib/i18n";
import { useUpdateChecker } from "@/hooks/useUpdateChecker";
import { ScrollMemory } from "@/hooks/useScrollMemory";

const Home = lazy(() => import("@/pages/Home"));
const Actualizaciones = lazy(() => import("@/pages/Actualizaciones"));
const MetaCampeones = lazy(() => import("@/pages/meta/MetaCampeones"));
const ChampionDetail = lazy(() => import("@/pages/meta/ChampionDetail"));
const MetaItems = lazy(() => import("@/pages/meta/MetaItems"));
const MetaRunas = lazy(() => import("@/pages/meta/MetaRunas"));
const Login = lazy(() => import("@/pages/Login"));
const ResetPassword = lazy(() => import("@/pages/ResetPassword"));
const Perfil = lazy(() => import("@/pages/Perfil"));
const PerfilPublico = lazy(() => import("@/pages/PerfilPublico"));
const MetaComparar = lazy(() => import("@/pages/MetaComparar"));
const Guias = lazy(() => import("@/pages/Guias"));
const Equipo = lazy(() => import("@/pages/Equipo"));
const Torneos = lazy(() => import("@/pages/Torneos"));
const Calendario = lazy(() => import("@/pages/Calendario"));
const Puntos = lazy(() => import("@/pages/Puntos"));
const Admin = lazy(() => import("@/pages/Admin"));
const NotFound = lazy(() => import("@/pages/not-found"));

function PageLoader() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
    </div>
  );
}

function Router() {
  const [location] = useLocation();
  return (
    <>
      <ScrollMemory />
      <RevealObserver />
      <ScrollProgress />
      <Navbar />
      <Suspense fallback={<PageLoader />}>
        <div key={location} className="page-enter">
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/actualizaciones" component={Actualizaciones} />
          <Route path="/meta/campeones" component={MetaCampeones} />
          <Route path="/meta/campeones/:slug" component={ChampionDetail} />
          <Route path="/meta/items" component={MetaItems} />
          <Route path="/meta/runas" component={MetaRunas} />
          {/* Comparación con enlace propio para compartir y buscar: /meta/comparar/jinx/vs/ahri */}
          <Route path="/meta/comparar/:a/vs/:b" component={MetaComparar} />
          <Route path="/meta/comparar" component={MetaComparar} />
          <Route path="/login" component={Login} />
          <Route path="/reset-password" component={ResetPassword} />
          <Route path="/perfil" component={Perfil} />
          <Route path="/perfil/:username" component={PerfilPublico} />
          <Route path="/guias" component={Guias} />
          <Route path="/equipo" component={Equipo} />
          <Route path="/torneos" component={Torneos} />
          <Route path="/calendario" component={Calendario} />
          <Route path="/puntos" component={Puntos} />
          <Route path="/admin" component={Admin} />
          <Route component={NotFound} />
        </Switch>
        </div>
      </Suspense>
      <Footer />
      {/* Hueco para que la barra inferior no tape el pie en móvil. */}
      <div className="h-16 md:hidden" aria-hidden="true" />
      <MobileTabBar />
      <InstallPrompt />
      <CommandPalette />
    </>
  );
}

function AppWithUpdates() {
  useUpdateChecker();
  return (
    <>
      <div className="app-bg" aria-hidden="true">
        <div className="app-bg__grid" />
        <div className="app-bg__noise" />
      </div>
      <LanguageProvider>
        <AuthProvider>
          <TooltipProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <Router />
            </WouterRouter>
            <Toaster />
          </TooltipProvider>
        </AuthProvider>
      </LanguageProvider>
    </>
  );
}

function App() {
  return <AppWithUpdates />;
}

export default App;
