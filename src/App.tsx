import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { AccountMenu } from "@/components/AccountMenu";
import { LeaveLensMark } from "@/components/LeaveLensMark";
import { RequireSignIn, useUser } from "@/lib/auth";
import { Calendar as CalendarIcon, Check, FileText, LayoutDashboard } from "@/lib/icons";
import Dashboard from "./pages/Dashboard";
import MyRequests from "./pages/MyRequests";
import Approvals from "./pages/Approvals";
import Calendar from "./pages/Calendar";
import SignIn from "./pages/SignIn";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const Shell = ({ children }: { children: ReactNode }) => {
  const user = useUser();
  const nav = [
    { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { label: "My requests", href: "/requests", icon: FileText },
    { label: "Calendar", href: "/calendar", icon: CalendarIcon },
    ...(user?.role === "manager" ? [{ label: "Approvals", href: "/approvals", icon: Check }] : []),
  ];
  return (
    <AppShell
      layout="sidebar"
      appName="LeaveLens"
      logo={<LeaveLensMark className="size-6 text-[var(--action-primary)]" />}
      nav={nav}
      footer={<AccountMenu />}
    >
      {children}
    </AppShell>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<SignIn />} />
          <Route
            path="/*"
            element={
              <RequireSignIn>
                <Shell>
                  <Routes>
                    <Route path="/" element={<Navigate to="/dashboard" replace />} />
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/requests" element={<MyRequests />} />
                    <Route path="/calendar" element={<Calendar />} />
                    <Route path="/approvals" element={<Approvals />} />
                    {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Shell>
              </RequireSignIn>
            }
          />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
