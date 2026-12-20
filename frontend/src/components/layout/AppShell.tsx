import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useMediaQuery } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { ContextPanelContent } from "./ContextPanel";
import { SidebarContent } from "./Sidebar";
import { Topbar } from "./Topbar";

const UI_KEY = "serendipity.ui.v1";

interface UiPrefs {
  sidebarCollapsed: boolean;
  contextOpen: boolean;
}

function readUiPrefs(): UiPrefs {
  try {
    const raw = window.localStorage.getItem(UI_KEY);
    if (!raw) return { sidebarCollapsed: false, contextOpen: false };
    const parsed = JSON.parse(raw) as Partial<UiPrefs>;
    return {
      sidebarCollapsed: Boolean(parsed.sidebarCollapsed),
      contextOpen: Boolean(parsed.contextOpen),
    };
  } catch {
    return { sidebarCollapsed: false, contextOpen: false };
  }
}

export function AppShell() {
  const location = useLocation();
  const isMobileNav = useMediaQuery("(max-width: 899px)");
  const isCompactContext = useMediaQuery("(max-width: 1179px)");

  const [ui, setUi] = useState<UiPrefs>(readUiPrefs);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [contextSheetOpen, setContextSheetOpen] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(UI_KEY, JSON.stringify(ui));
    } catch {
      /* storage can be unavailable in private mode */
    }
  }, [ui]);

  useEffect(() => {
    setMobileNavOpen(false);
    setContextSheetOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isCompactContext) setContextSheetOpen(false);
  }, [isCompactContext]);

  useEffect(() => {
    if (!isMobileNav) setMobileNavOpen(false);
  }, [isMobileNav]);

  const isInvestigation = location.pathname.startsWith("/investigation/");
  const contextActive = isInvestigation ? false : isCompactContext ? contextSheetOpen : ui.contextOpen;

  const toggleContext = () => {
    if (isCompactContext) {
      setContextSheetOpen((open) => !open);
    } else {
      setUi((current) => ({ ...current, contextOpen: !current.contextOpen }));
    }
  };

  const navigateAway = () => {
    setMobileNavOpen(false);
    setContextSheetOpen(false);
  };

  return (
    <div className="flex min-h-screen w-full bg-transparent text-ink-soft">
      <a
        href="#main-content"
        className="sr-only z-[60] rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to main content
      </a>

      {/* Desktop navigation */}
      {!isMobileNav && (
        <aside
          aria-label="Sidebar"
          className={cn(
            "sticky top-0 z-30 hidden h-screen shrink-0 overflow-hidden border-r border-line bg-surface transition-[width] duration-150 ease-out min-[900px]:block",
            ui.sidebarCollapsed ? "w-[64px]" : "w-[236px]"
          )}
        >
          <SidebarContent
            collapsed={ui.sidebarCollapsed}
            onToggleCollapse={() =>
              setUi((current) => ({ ...current, sidebarCollapsed: !current.sidebarCollapsed }))
            }
          />
        </aside>
      )}

      {/* Mobile navigation drawer */}
      {isMobileNav && (
        <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
          <SheetContent
            side="left"
            showCloseButton={false}
            className="w-[292px] max-w-[86vw] gap-0 border-line bg-surface-2 p-0"
          >
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <SheetDescription className="sr-only">
              Workspace pages, tools and local profile menu.
            </SheetDescription>
            <SidebarContent
              collapsed={false}
              onCloseMobile={() => setMobileNavOpen(false)}
              onNavigate={() => setMobileNavOpen(false)}
            />
          </SheetContent>
        </Sheet>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          onOpenNav={() => setMobileNavOpen(true)}
          onToggleContext={toggleContext}
          contextActive={contextActive}
        />

        <div className="flex min-w-0 flex-1">
          <main id="main-content" className="min-w-0 flex-1">
            <Outlet />
          </main>

          {/* Desktop context panel (hidden on investigation canvas which has its own node inspector) */}
          {!isInvestigation && !isCompactContext && ui.contextOpen && (
            <aside
              aria-label="Workspace context"
              className="sticky top-[48px] hidden h-[calc(100vh-48px)] w-[340px] shrink-0 border-l border-line bg-surface min-[1180px]:flex min-[1180px]:flex-col"
            >
              <ContextPanelContent onNavigate={navigateAway} />
            </aside>
          )}
        </div>
      </div>

      {/* Compact / tablet context drawer */}
      {isCompactContext && (
        <Sheet open={contextSheetOpen} onOpenChange={setContextSheetOpen}>
          <SheetContent
            side="right"
            showCloseButton={false}
            className="w-[370px] max-w-[94vw] gap-0 border-line bg-surface-2 p-0"
          >
            <SheetTitle className="sr-only">Workspace context</SheetTitle>
            <SheetDescription className="sr-only">
              Context, metrics and actions for the current research view.
            </SheetDescription>
            <ContextPanelContent
              onNavigate={() => setContextSheetOpen(false)}
              onClose={() => setContextSheetOpen(false)}
            />
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}
