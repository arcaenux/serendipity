import { ChevronRight, Menu, PanelRightClose, PanelRightOpen, Plus } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { TipButton } from "@/components/common/Tips";
import { useAppStatus } from "@/context/status";
import { truncate } from "@/lib/format";
import { useWorkspace } from "@/lib/hooks";
import { cn } from "@/lib/utils";

const ROUTE_TITLES: Record<string, string> = {
  "/discover": "/0.1 BRIEFING",
  "/investigations": "/0.2 DOSSIERS",
  "/library": "/0.3 CORPUS",
  "/saved": "/0.4 LEADS",
  "/sources": "/0.5 TELEMETRY",
  "/history": "/0.6 LOGS",
  "/settings": "/0.7 CONFIG",
};

interface TopbarProps {
  onOpenNav: () => void;
  onToggleContext: () => void;
  contextActive: boolean;
}

export function Topbar({ onOpenNav, onToggleContext, contextActive }: TopbarProps) {
  const location = useLocation();
  const state = useWorkspace();
  const { status, error } = useAppStatus();

  const isInvestigation = location.pathname.startsWith("/investigation/");
  const invId = isInvestigation ? location.pathname.split("/")[2] : undefined;
  const currentInv = invId ? state.investigations.find((i) => i.id === invId) : undefined;
  const title = ROUTE_TITLES[location.pathname] ?? (isInvestigation ? "DOSSIER" : "WORKBENCH");

  return (
    <header className="sticky top-0 z-30 flex h-[48px] shrink-0 items-center justify-between gap-3 border-b border-line bg-white px-4 text-ink-strong md:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <TipButton
          label="Open navigation"
          variant="ghost"
          size="icon-sm"
          onClick={onOpenNav}
          className="text-muted-foreground hover:bg-surface-2 hover:text-ink-strong min-[900px]:hidden"
        >
          <Menu className="size-4" aria-hidden="true" />
        </TipButton>

        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 font-mono text-xs">
          {isInvestigation ? (
            <>
              <Link
                to="/investigations"
                className="hidden shrink-0 text-muted-foreground transition-colors hover:text-ink-strong sm:inline"
              >
                DOSSIERS
              </Link>
              <ChevronRight className="hidden size-3.5 shrink-0 text-muted-foreground sm:block" aria-hidden="true" />
              <span className="truncate font-medium text-white" aria-current="page">
                {currentInv ? truncate(currentInv.question, 56) : "ACTIVE DOSSIER"}
              </span>
            </>
          ) : (
            <>
              <span className="hidden shrink-0 text-muted-foreground sm:inline">WORKSPACE</span>
              <ChevronRight className="hidden size-3.5 shrink-0 text-muted-foreground sm:block" aria-hidden="true" />
              <span className="truncate font-medium text-white" aria-current="page">
                {title}
              </span>
            </>
          )}
        </nav>
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        <Link
          to="/sources"
          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-line bg-white px-2.5 text-[11px] font-medium text-ink-soft transition-colors hover:border-line-strong hover:text-ink-strong"
        >
          <span
            className={cn(
              "size-1.5 rounded-full",
              error ? "bg-[#cd4246]" : status ? "bg-[#238551]" : "bg-[#8a929b]"
            )}
          />
          <span className="hidden sm:inline">
            {error ? "SYS:OFFLINE" : status ? "OPENALEX:ONLINE" : "SYS:CHECKING"}
          </span>
        </Link>

        <Link
          to="/discover"
          className="inline-flex h-7 items-center gap-1 rounded-md bg-[#713db7] px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#60339d]"
        >
          <Plus className="size-3.5" aria-hidden="true" />
          <span>NEW BRIEF</span>
        </Link>

        {!isInvestigation && (
          <TipButton
            label={contextActive ? "Hide panel" : "Show panel"}
            variant="ghost"
            size="icon-sm"
            onClick={onToggleContext}
            aria-pressed={contextActive}
            className="text-muted-foreground hover:bg-surface-2 hover:text-ink-strong"
          >
            {contextActive ? (
              <PanelRightClose className="size-4" aria-hidden="true" />
            ) : (
              <PanelRightOpen className="size-4" aria-hidden="true" />
            )}
          </TipButton>
        )}
      </div>
    </header>
  );
}
