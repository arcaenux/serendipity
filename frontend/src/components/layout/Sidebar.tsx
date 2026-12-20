import {
  Bookmark,
  Database,
  Download,
  GitBranch,
  History,
  Library,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Terminal,
  Trash2,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { BrandLockup, BrandMark } from "@/components/brand/BrandMark";
import { TipButton } from "@/components/common/Tips";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { downloadTextFile } from "@/lib/download";
import { useWorkspace } from "@/lib/hooks";
import { clearResearchData, exportData } from "@/lib/store";
import { cn } from "@/lib/utils";

interface SidebarContentProps {
  collapsed: boolean;
  onToggleCollapse?: () => void;
  onCloseMobile?: () => void;
  onNavigate?: () => void;
}

interface NavEntry {
  to: string;
  index: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

function isPathActive(pathname: string, to: string): boolean {
  return pathname === to || pathname.startsWith(`${to}/`);
}

function SidebarNavItem({
  entry,
  collapsed,
  onNavigate,
}: {
  entry: NavEntry;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const location = useLocation();
  const active = isPathActive(location.pathname, entry.to);
  const Icon = entry.icon;

  const content = (
    <NavLink
      to={entry.to}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex h-8 items-center gap-2 rounded-[4px] px-2 text-[12.5px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        collapsed && "justify-center px-0",
        active
          ? "bg-[#f2ebfa] text-[#713db7]"
          : "text-ink-soft hover:bg-[#f6f4f8] hover:text-ink-strong"
      )}
    >
      <Icon
        className={cn(
          "size-3.5 shrink-0",
          active ? "text-[#713db7]" : "text-muted-foreground group-hover:text-ink-strong"
        )}
        aria-hidden="true"
      />
      {!collapsed && (
        <>
          <span className="min-w-0 flex-1 truncate">{entry.label}</span>
          {typeof entry.badge === "number" && entry.badge > 0 && (
            <span
              className={cn(
                "font-mono text-[10.5px] tabular-nums",
                active ? "text-[#713db7]" : "text-muted-foreground"
              )}
            >
              {entry.badge}
            </span>
          )}
        </>
      )}
    </NavLink>
  );

  if (!collapsed) return content;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{content}</TooltipTrigger>
      <TooltipContent side="right">
        {entry.label}
        {entry.badge ? ` (${entry.badge})` : ""}
      </TooltipContent>
    </Tooltip>
  );
}

export function SidebarContent({
  collapsed,
  onToggleCollapse,
  onCloseMobile,
  onNavigate,
}: SidebarContentProps) {
  const state = useWorkspace();
  const location = useLocation();
  const navigate = useNavigate();
  const [confirmClear, setConfirmClear] = useState(false);
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        if (!collapsed) {
          e.preventDefault();
          searchRef.current?.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [collapsed]);

  const primaryEntries: NavEntry[] = [
    { to: "/discover", index: "/0.1", label: "Briefing", icon: Terminal },
    {
      to: "/investigations",
      index: "/0.2",
      label: "Dossiers",
      icon: GitBranch,
      badge: state.investigations.length,
    },
    { to: "/library", index: "/0.3", label: "Corpus", icon: Library, badge: state.papers.length },
    { to: "/saved", index: "/0.4", label: "Saved Leads", icon: Bookmark, badge: state.saved.length },
  ];

  const systemEntries: NavEntry[] = [
    { to: "/sources", index: "/0.5", label: "Data Sources", icon: Database },
    { to: "/history", index: "/0.6", label: "Activity Log", icon: History },
    { to: "/settings", index: "/0.7", label: "Settings", icon: Settings },
  ];

  const recentDossiers = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? state.investigations.filter((i) => i.question.toLowerCase().includes(q))
      : state.investigations;
    return list.slice(0, 6);
  }, [state.investigations, query]);

  const handleExport = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    const ok = downloadTextFile(
      `serendipity-export-${stamp}.json`,
      exportData(),
      "application/json;charset=utf-8"
    );
    if (ok) toast.success("Workspace exported");
    else toast.error("Export failed");
  };

  const handleClearResearch = () => {
    clearResearchData();
    setConfirmClear(false);
    toast.success("Local research data cleared");
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      {/* Brand Header */}
      <div
        className={cn(
          "flex h-[48px] shrink-0 items-center gap-2 border-b border-line px-3",
          collapsed ? "justify-center px-2" : "justify-between"
        )}
      >
        {collapsed ? <BrandMark /> : <BrandLockup />}
        {onToggleCollapse && !collapsed && (
          <TipButton
            label="Collapse rail"
            variant="ghost"
            size="icon-sm"
            onClick={onToggleCollapse}
            className="text-muted-foreground hover:bg-[#f0f2f4] hover:text-ink-strong"
          >
            <PanelLeftClose className="size-3.5" aria-hidden="true" />
          </TipButton>
        )}
        {collapsed && onToggleCollapse && (
          <TipButton
            label="Expand rail"
            variant="ghost"
            size="icon-sm"
            side="right"
            onClick={onToggleCollapse}
            className="text-muted-foreground hover:bg-[#f0f2f4] hover:text-ink-strong"
          >
            <PanelLeftOpen className="size-3.5" aria-hidden="true" />
          </TipButton>
        )}
        {onCloseMobile && (
          <Button variant="ghost" size="icon-sm" onClick={onCloseMobile} aria-label="Close">
            <X className="size-4" aria-hidden="true" />
          </Button>
        )}
      </div>

      {/* Filter Input */}
      {!collapsed && (
        <div className="border-b border-line-soft p-2.5">
          <div className="flex h-8 items-center gap-2 rounded-[4px] border border-line bg-[#f7f7f7] px-2 focus-within:border-[#1e2124] focus-within:bg-white">
            <Search className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter dossiers..."
              aria-label="Filter dossiers"
              className="w-full bg-transparent text-xs text-ink-strong placeholder:text-muted-foreground focus:outline-none"
            />
            <kbd className="shrink-0 font-mono text-[10px] text-muted-2">⌘K</kbd>
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav aria-label="Primary navigation" className="pretty-scroll flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-2.5">
        <div>
          {!collapsed && (
            <p className="mb-1.5 px-2 font-mono text-[10px] font-semibold tracking-wider text-muted-2 uppercase">
              Workspace
            </p>
          )}
          <div className="flex flex-col gap-0.5">
            {primaryEntries.map((entry) => (
              <SidebarNavItem
                key={entry.to}
                entry={entry}
                collapsed={collapsed}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        </div>

        {/* Active Dossiers */}
        {!collapsed && (
          <div>
            <div className="mb-1.5 flex items-center justify-between px-2">
              <p className="font-mono text-[10px] font-semibold tracking-wider text-muted-2 uppercase">
                Recent investigations
              </p>
              <Link
                to="/discover"
                onClick={onNavigate}
                aria-label="New brief"
                className="inline-flex size-4 items-center justify-center rounded-[3px] border border-line text-muted-foreground hover:border-[#1e2124] hover:text-ink-strong"
              >
                <Plus className="size-3" aria-hidden="true" />
              </Link>
            </div>
            {recentDossiers.length === 0 ? (
              <p className="px-2 py-1 text-[11.5px] text-muted-foreground">No dossiers recorded</p>
            ) : (
              <div className="flex flex-col gap-0.5">
                {recentDossiers.map((inv) => {
                  const active = location.pathname === `/investigation/${inv.id}`;
                  const dotColor =
                    inv.status === "completed"
              ? "bg-[#713db7]"
                      : inv.status === "running"
                        ? "bg-[#2d72d2]"
                        : inv.status === "failed"
                          ? "bg-[#cd4246]"
                          : "bg-[#8a929b]";
                  return (
                    <Link
                      key={inv.id}
                      to={`/investigation/${inv.id}`}
                      onClick={onNavigate}
                      className={cn(
                        "flex h-7 items-center gap-2 rounded-[4px] px-2 text-xs transition-colors",
                        active
                          ? "bg-[#eceff2] font-semibold text-ink-strong"
                          : "text-ink-soft hover:bg-[#f7f7f7] hover:text-ink-strong"
                      )}
                    >
                      <span className={cn("size-1.5 shrink-0 rounded-full", dotColor)} />
                      <span className="min-w-0 flex-1 truncate">{inv.question}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="mt-auto">
          {!collapsed && (
            <p className="mb-1.5 px-2 font-mono text-[10px] font-semibold tracking-wider text-muted-2 uppercase">
              Tools
            </p>
          )}
          <div className="flex flex-col gap-0.5">
            {systemEntries.map((entry) => (
              <SidebarNavItem
                key={entry.to}
                entry={entry}
                collapsed={collapsed}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        </div>
      </nav>

      {/* Operator Footer */}
      <div className="border-t border-line p-2.5">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={cn(
                "flex w-full items-center gap-2 rounded-[4px] border border-line bg-[#f7f7f7] px-2 py-1.5 text-left transition-colors hover:border-[#c5ccd4]",
                collapsed && "justify-center border-transparent bg-transparent px-0"
              )}
            >
              <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-[3px] bg-[#1e2124] text-white">
                <UserRound className="size-3.5" aria-hidden="true" />
              </span>
              {!collapsed && (
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-ink-strong">
                    {state.profile.name.trim() || "OPERATOR"}
                  </span>
                  <span className="block truncate font-mono text-[10px] text-muted-foreground">
                    Local workspace
                  </span>
                </span>
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="right" align="end" className="w-52">
            <DropdownMenuLabel className="font-mono text-[11px] text-muted-foreground">
              Workspace menu
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => { onNavigate?.(); navigate("/settings"); }}>
              <Settings className="size-3.5" aria-hidden="true" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={handleExport}>
              <Download className="size-3.5" aria-hidden="true" />
              Export JSON
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => setConfirmClear(true)}>
              <Trash2 className="size-3.5" aria-hidden="true" />
              Clear local data
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Dialog open={confirmClear} onOpenChange={setConfirmClear}>
        <DialogContent className="rounded-[6px] border-line bg-surface">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-ink-strong">
              Clear local research data?
            </DialogTitle>
            <DialogDescription className="text-xs text-ink-soft">
              Permanently deletes all dossiers, saved papers, and leads from browser storage.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setConfirmClear(false)}>
              Cancel
            </Button>
            <Button variant="destructive" size="sm" onClick={handleClearResearch}>
              Clear data
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
