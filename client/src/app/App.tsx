import React, { lazy, Suspense } from "react";
import { Route, Switch, Redirect } from "wouter";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import ErrorBoundary from "@/components/feedback/ErrorBoundary";
import { ThemeProvider } from "@/contexts/theme/ThemeContext";
import { AuthProvider, useAuth } from "@/contexts/auth/AuthContext";
import { DiariasProvider } from "@/contexts/operations/DiariasContext";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Skeleton } from "@/components/ui/skeleton";

// Páginas em code-splitting: cada módulo só baixa quando é usado,
// deixando o carregamento inicial (login/dashboard) mais rápido.
const LoginPage = lazy(() => import("@/pages/auth/LoginPage").then(m => ({ default: m.LoginPage })));
const DashboardPage = lazy(() => import("@/pages/dashboard/DashboardPage").then(m => ({ default: m.DashboardPage })));
const DiariasPage = lazy(() => import("@/pages/records/DiariasPage").then(m => ({ default: m.DiariasPage })));
const CorrecoesPage = lazy(() => import("@/pages/records/CorrecoesPage").then(m => ({ default: m.CorrecoesPage })));
const AuditoriaPage = lazy(() => import("@/pages/admin/AuditoriaPage").then(m => ({ default: m.AuditoriaPage })));
const UsuariosPage = lazy(() => import("@/pages/admin/UsuariosPage").then(m => ({ default: m.UsuariosPage })));
const OperationsPage = lazy(() => import("@/pages/operations/OperationsPage").then(m => ({ default: m.OperationsPage })));
const NotFound = lazy(() => import("@/pages/system/NotFound"));

import { OperationsProvider } from "@/contexts/operations/OperationsContext";
import { PermissionKey } from "@/types";

/** Fallback de carregamento dos módulos sob demanda. */
const PageLoading: React.FC = () => (
  <div className="p-8 space-y-4">
    <Skeleton className="h-8 w-64" />
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-full rounded-2xl" />)}
    </div>
    <Skeleton className="h-64 w-full rounded-2xl" />
  </div>
);

// Componente de Rota Protegida
const ProtectedRoute: React.FC<{
  component: React.ComponentType;
  requiredRole?: "admin" | "gerente" | "financeiro" | "porteiro";
  requiredPermission?: PermissionKey;
}> = ({ component: Component, requiredRole, requiredPermission }) => {
  const { isAuthenticated, role, can } = useAuth();

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  // Se requer permissão específica, bloqueia também acesso direto pela URL.
  if (requiredPermission && !can(requiredPermission)) {
    return (
      <DashboardLayout>
        <div className="p-8 text-center space-y-3 bg-card border border-border rounded-2xl max-w-md mx-auto my-12">
          <h2 className="text-xl font-bold text-destructive">Acesso Restrito</h2>
          <p className="text-sm text-muted-foreground">
            Seu perfil atual ({role?.toUpperCase()}) não possui permissão para acessar esta área.
          </p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <Suspense fallback={<PageLoading />}>
        <Component />
      </Suspense>
    </DashboardLayout>
  );
};

function Router() {
  const { isAuthenticated } = useAuth();

  return (
    <Switch>
      {/* Rota Raiz: Se autenticado vai para Dashboard, senão exibe Login */}
      <Route path="/">
        {isAuthenticated ? (
          <DashboardLayout>
            <Suspense fallback={<PageLoading />}>
              <DashboardPage />
            </Suspense>
          </DashboardLayout>
        ) : (
          <Suspense fallback={<PageLoading />}>
            <LoginPage />
          </Suspense>
        )}
      </Route>

      <Route path="/login">
        {isAuthenticated ? <Redirect to="/" /> : <Suspense fallback={<PageLoading />}><LoginPage /></Suspense>}
      </Route>

      <Route path="/diarias">
        <ProtectedRoute component={DiariasPage} requiredPermission="diaries:view" />
      </Route>

      <Route path="/correcoes">
        <ProtectedRoute component={CorrecoesPage} requiredPermission="corrections:view" />
      </Route>

      <Route path="/auditoria">
        <ProtectedRoute component={AuditoriaPage} requiredPermission="audit:view" />
      </Route>

      <Route path="/usuarios">
        <ProtectedRoute component={UsuariosPage} requiredPermission="users:view" />
      </Route>

      <Route path="/central"><ProtectedRoute component={() => <OperationsPage module="central" />} requiredPermission="central:view" /></Route>
      <Route path="/gate"><ProtectedRoute component={() => <OperationsPage module="gate" />} requiredPermission="gate:view" /></Route>
      <Route path="/today"><ProtectedRoute component={() => <OperationsPage module="today" />} requiredPermission="today:view" /></Route>
      <Route path="/planned"><ProtectedRoute component={() => <OperationsPage module="planned" />} requiredPermission="planning:view" /></Route>
      <Route path="/calendar"><ProtectedRoute component={() => <OperationsPage module="calendar" />} requiredPermission="calendar:view" /></Route>
      <Route path="/workers"><ProtectedRoute component={() => <OperationsPage module="workers" />} requiredPermission="workers:view" /></Route>
      <Route path="/overtime"><ProtectedRoute component={() => <OperationsPage module="overtime" />} requiredPermission="overtime:view" /></Route>
      <Route path="/closing"><ProtectedRoute component={() => <OperationsPage module="closing" />} requiredPermission="closing:view" /></Route>
      <Route path="/payments"><ProtectedRoute component={() => <OperationsPage module="payments" />} requiredPermission="payments:view" /></Route>
      <Route path="/reports"><ProtectedRoute component={() => <OperationsPage module="reports" />} requiredPermission="reports:view" /></Route>
      <Route path="/tv"><ProtectedRoute component={() => <OperationsPage module="tv" />} requiredPermission="tv:view" /></Route>
      <Route path="/settings"><ProtectedRoute component={() => <OperationsPage module="settings" />} requiredPermission="settings:view" /></Route>

      {/* Rota 404 */}
      <Route component={NotFound} />
    </Switch>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light" switchable>
        <TooltipProvider>
          <AuthProvider>
            <OperationsProvider>
              <DiariasProvider>
                <Toaster position="top-right" richColors />
                <Router />
              </DiariasProvider>
            </OperationsProvider>
          </AuthProvider>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
