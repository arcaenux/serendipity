import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppStatusProvider } from "@/context/status";
import { setNavigator } from "@/lib/navigation";
import DiscoverPage from "@/pages/DiscoverPage";
import HistoryPage from "@/pages/HistoryPage";
import InvestigationPage from "@/pages/InvestigationPage";
import InvestigationsPage from "@/pages/InvestigationsPage";
import LibraryPage from "@/pages/LibraryPage";
import NotFoundPage from "@/pages/NotFoundPage";
import SavedPage from "@/pages/SavedPage";
import SettingsPage from "@/pages/SettingsPage";
import SourcesPage from "@/pages/SourcesPage";

/** Gives non-React modules (the SSE runner) access to React Router navigation. */
function NavigatorBridge() {
  const navigate = useNavigate();
  useEffect(() => {
    setNavigator(navigate);
    return () => setNavigator(null);
  }, [navigate]);
  return null;
}

export default function App() {
  return (
    <TooltipProvider delayDuration={250}>
      <BrowserRouter>
        <NavigatorBridge />
        <AppStatusProvider>
          <Routes>
            <Route element={<AppShell />}>
              <Route path="/" element={<Navigate to="/discover" replace />} />
              <Route path="/discover" element={<DiscoverPage />} />
              <Route path="/investigations" element={<InvestigationsPage />} />
              <Route path="/investigation/:id" element={<InvestigationPage />} />
              <Route path="/library" element={<LibraryPage />} />
              <Route path="/saved" element={<SavedPage />} />
              <Route path="/sources" element={<SourcesPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
          <Toaster />
        </AppStatusProvider>
      </BrowserRouter>
    </TooltipProvider>
  );
}
