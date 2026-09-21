import React from "react";
import { Route, Switch, Redirect } from "wouter";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import ErrorBoundary from "@/components/feedback/ErrorBoundary";
import { ThemeProvider } from "@/contexts/theme/ThemeContext";
import { AuthProvider, useAuth } from "@/contexts/auth/AuthContext";
import { DiariasProvider } from "@/contexts/operations/DiariasContext";
import { DashboardLayout } from "@/components/layout/DashboardLayout";

// Páginas
import { LoginPage } from "@/pages/auth/LoginPage";
import { DashboardPage } from "@/pages/dashboard/DashboardPage";
import { DiariasPage } from "@/pages/records/DiariasPage";
import { CorrecoesPage } from "@/pages/records/CorrecoesPage";
import { AuditoriaPage } from "@/pages/admin/AuditoriaPage";
import { UsuariosPage } from "@/pages/admin/UsuariosPage";
import NotFound from "@/pages/system/NotFound";
import { OperationsPage } from "@/pages/operations/OperationsPage";
import { OperationsProvider } from "@/contexts/operations/OperationsContext";
import { PermissionKey } from "@/types";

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
      <Component />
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
            <DashboardPage />
          </DashboardLayout>
        ) : (
          <LoginPage />
        )}
      </Route>

      <Route path="/login">
        {isAuthenticated ? <Redirect to="/" /> : <LoginPage />}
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
