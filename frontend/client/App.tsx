import "./global.css";

import { ReactElement } from "react";
import { Toaster } from "@/components/ui/toaster";
import { createRoot } from "react-dom/client";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Role, StoreProvider, useStore } from "@/lib/store";
import AppLayout from "@/components/AppLayout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Requests from "./pages/Requests";
import History from "./pages/History";
import Accounts from "./pages/Accounts";
import Account from "./pages/Account";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

function RoleGuard({ roles, children }: { roles: Role[]; children: ReactElement }) {
  const { user } = useStore();
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to={user.role === "supplies" ? "/requests" : "/"} replace />;
  return children;
}

function Gate() {
  const { ready } = useStore();
  if (!ready)
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-100 text-sm font-medium text-neutral-500">
        Connecting to the backend…
      </div>
    );

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<AppLayout />}>
          <Route
            path="/"
            element={
              <RoleGuard roles={["sa", "supervisor"]}>
                <Dashboard />
              </RoleGuard>
            }
          />
          <Route path="/requests" element={<Requests />} />
          <Route
            path="/history"
            element={
              <RoleGuard roles={["supervisor"]}>
                <History />
              </RoleGuard>
            }
          />
          <Route
            path="/accounts"
            element={
              <RoleGuard roles={["supervisor"]}>
                <Accounts />
              </RoleGuard>
            }
          />
          <Route path="/account" element={<Account />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <StoreProvider>
        <Gate />
      </StoreProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

createRoot(document.getElementById("root")!).render(<App />);
