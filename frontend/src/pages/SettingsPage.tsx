import {
  Bookmark,
  Download,
  FileText,
  FlaskConical,
  HardDrive,
  Info,
  RotateCcw,
  Save,
  Trash2,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Notice } from "@/components/common/Notice";
import { PageHeader, SectionHeading } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { downloadTextFile } from "@/lib/download";
import { useDocumentTitle, useWorkspace } from "@/lib/hooks";
import {
  applyPrefsToDocument,
  clearResearchData,
  exportData,
  getStorageSize,
  resetAllData,
  setProfileName,
  updatePrefs,
} from "@/lib/store";

const LIMIT_CHOICES = [4, 6, 8, 10, 12];

function profileInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "";
  return words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function StorageRow({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="flex items-center gap-2 text-ink-soft">
        <Icon className="size-3.5 text-muted-foreground" aria-hidden="true" />
        {label}
      </dt>
      <dd className="font-semibold text-ink-strong tabular-nums">{value}</dd>
    </div>
  );
}

export default function SettingsPage() {
  useDocumentTitle("Settings");
  const state = useWorkspace();
  const [name, setName] = useState(state.profile.name);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setName(state.profile.name);
  }, [state.profile.name]);

  useEffect(() => {
    applyPrefsToDocument();
  }, [state.prefs.compact, state.prefs.reduceMotion]);

  const cleanName = name.trim();
  const nameDirty = cleanName !== state.profile.name;
  const storageBytes = getStorageSize();

  const handleSaveName = (event: FormEvent) => {
    event.preventDefault();
    if (!nameDirty) return;
    const next = cleanName.slice(0, 60);
    setProfileName(next);
    setName(next);
    toast.success(next ? "Profile saved" : "Display name cleared", {
      description: "Stored only in this browser. There is no account or sync.",
    });
  };

  const handleLimitChange = (value: string) => {
    const next = Number(value);
    if (!LIMIT_CHOICES.includes(next)) return;
    updatePrefs({ limit: next });
    toast.success("Default works updated", {
      description: `New investigations in Discover will start with up to ${next} works.`,
    });
  };

  const handleExport = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    const ok = downloadTextFile(
      `serendipity-workspace-${stamp}.json`,
      exportData(),
      "application/json;charset=utf-8"
    );
    if (ok) {
      toast.success("Workspace exported", {
        description:
          "Local history, saved items, preferences and profile downloaded as JSON.",
      });
    } else {
      toast.error("Export failed", {
        description: "This browser blocked the file download.",
      });
    }
  };

  const handleClearResearch = () => {
    const counts = {
      investigations: state.investigations.length,
      saved: state.saved.length,
      papers: state.papers.length,
    };
    clearResearchData();
    setConfirmClear(false);
    toast.success("Local research data cleared", {
      description: `${counts.investigations} investigations, ${counts.saved} saved discoveries and ${counts.papers} saved papers removed. Preferences and profile were kept.`,
    });
  };

  const handleResetAll = () => {
    resetAllData();
    applyPrefsToDocument();
    setName("");
    setConfirmReset(false);
    toast.success("Workspace reset", {
      description: "Research data, preferences and profile were restored to defaults.",
    });
  };

  const initials = profileInitials(name);

  return (
    <div className="page-container max-w-[1120px] view-enter">
      <PageHeader
        eyebrow="Tools"
        title="Settings"
        description="Display preferences and local workspace data. Your profile name, history, saved items and preferences are stored in this browser only — there is no account, server database or sync."
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="density-space min-w-0 space-y-8">
          {/* Profile */}
          <section aria-labelledby="settings-profile-heading">
            <SectionHeading
              title={<span id="settings-profile-heading">Profile</span>}
              description="A display name for this local workspace. It is never sent to the backend or attached to requests."
              className="mb-4"
            />
            <div className="rounded-2xl border border-line bg-surface p-4 shadow-[0_22px_46px_-42px_rgba(18,39,28,0.55)] sm:p-5">
              <div className="mb-4 flex items-center gap-3">
                <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-olive-soft text-[0.86rem] font-semibold text-olive-strong ring-1 ring-[#e2d2ab]">
                  {initials || <UserRound className="size-5" aria-hidden="true" />}
                </span>
                <div className="min-w-0">
                  <p className="text-[0.88rem] font-semibold break-words text-ink-strong">
                    {cleanName || "Local workspace"}
                  </p>
                  <p className="text-[0.74rem] text-muted-foreground">
                    Stored on this device only
                  </p>
                </div>
              </div>

              <form
                onSubmit={handleSaveName}
                className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
              >
                <div className="min-w-0">
                  <Label
                    htmlFor="profile-name"
                    className="mb-2 block text-[0.8rem] font-semibold text-ink-strong"
                  >
                    Display name
                  </Label>
                  <Input
                    id="profile-name"
                    type="text"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={60}
                    placeholder="e.g. Mira"
                    autoComplete="name"
                    aria-describedby="profile-name-hint"
                    className="h-11 rounded-xl border-line bg-surface-2/50 text-sm text-ink-strong placeholder:text-muted-foreground/80 focus-visible:border-olive/70 focus-visible:bg-surface focus-visible:ring-olive/20"
                  />
                </div>
                <Button type="submit" disabled={!nameDirty} className="h-11">
                  <Save className="size-4" aria-hidden="true" />
                  Save profile
                </Button>
              </form>
              <div className="mt-2 flex flex-wrap items-start justify-between gap-2">
                <p id="profile-name-hint" className="text-[0.74rem] text-muted-foreground">
                  Optional label only — no email, password or account is created.
                </p>
                <span className="shrink-0 text-[0.7rem] text-muted-foreground tabular-nums">
                  {cleanName.length}/60
                </span>
              </div>
            </div>
          </section>

          {/* Preferences */}
          <section aria-labelledby="settings-prefs-heading">
            <SectionHeading
              title={<span id="settings-prefs-heading">Research &amp; display preferences</span>}
              description="Defaults applied when you start a new investigation and how the interface presents information. Changes save immediately on this device."
              className="mb-4"
            />
            <div className="divide-y divide-line-soft rounded-2xl border border-line bg-surface shadow-[0_22px_46px_-42px_rgba(18,39,28,0.55)]">
              <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:p-5">
                <div className="min-w-0 max-w-lg">
                  <Label
                    htmlFor="settings-default-limit"
                    className="text-[0.86rem] font-semibold text-ink-strong"
                  >
                    Default works per investigation
                  </Label>
                  <p className="mt-1 text-[0.79rem] leading-relaxed text-muted-foreground">
                    Pre-fills the limit in Discover. The backend accepts 3–12 works per pass; the
                    composer offers 4–12.
                  </p>
                </div>
                <Select value={String(state.prefs.limit)} onValueChange={handleLimitChange}>
                  <SelectTrigger
                    id="settings-default-limit"
                    aria-label="Default works per investigation"
                    className="h-10 w-full shrink-0 rounded-xl border-line bg-surface-2/50 px-3 text-sm font-medium text-ink-strong focus-visible:border-olive/70 focus-visible:ring-olive/20 sm:w-[148px]"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LIMIT_CHOICES.map((option) => (
                      <SelectItem key={option} value={String(option)}>
                        {option} works
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-start justify-between gap-4 p-4 sm:p-5">
                <div className="min-w-0 max-w-lg">
                  <Label
                    htmlFor="settings-compact"
                    className="text-[0.86rem] font-semibold text-ink-strong"
                  >
                    Compact density
                  </Label>
                  <p
                    id="settings-compact-desc"
                    className="mt-1 text-[0.79rem] leading-relaxed text-muted-foreground"
                  >
                    Tightens page padding, card spacing and lists. Applies immediately across the
                    workspace.
                  </p>
                </div>
                <Switch
                  id="settings-compact"
                  aria-label="Compact density"
                  aria-describedby="settings-compact-desc"
                  checked={state.prefs.compact}
                  onCheckedChange={(checked) => updatePrefs({ compact: Boolean(checked) })}
                  className="mt-0.5"
                />
              </div>

              <div className="flex items-start justify-between gap-4 p-4 sm:p-5">
                <div className="min-w-0 max-w-lg">
                  <Label
                    htmlFor="settings-reduced-motion"
                    className="text-[0.86rem] font-semibold text-ink-strong"
                  >
                    Reduce motion
                  </Label>
                  <p
                    id="settings-reduced-motion-desc"
                    className="mt-1 text-[0.79rem] leading-relaxed text-muted-foreground"
                  >
                    Minimises animations and transitions. Your operating system&apos;s own
                    reduced-motion preference is always respected as well.
                  </p>
                </div>
                <Switch
                  id="settings-reduced-motion"
                  aria-label="Reduce motion"
                  aria-describedby="settings-reduced-motion-desc"
                  checked={state.prefs.reduceMotion}
                  onCheckedChange={(checked) => updatePrefs({ reduceMotion: Boolean(checked) })}
                  className="mt-0.5"
                />
              </div>
            </div>
          </section>

          {/* Data actions */}
          <section aria-labelledby="settings-data-heading">
            <SectionHeading
              title={<span id="settings-data-heading">Local data</span>}
              description="Your research workspace is portable and erasable. Export a JSON backup before clearing anything."
              className="mb-4"
            />
            <div className="divide-y divide-line-soft rounded-2xl border border-line bg-surface shadow-[0_22px_46px_-42px_rgba(18,39,28,0.55)]">
              <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:p-5">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-surface-3 text-ink-soft">
                    <Download className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[0.86rem] font-semibold text-ink-strong">
                      Export workspace JSON
                    </h3>
                    <p className="mt-0.5 text-[0.79rem] leading-relaxed text-muted-foreground">
                      Downloads history, saved discoveries, saved papers, preferences and profile
                      name as a single JSON file. It contains no API keys.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleExport}
                  className="shrink-0 self-start sm:self-auto"
                >
                  <Download className="size-4" aria-hidden="true" />
                  Export JSON
                </Button>
              </div>

              <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:p-5">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-amber-soft text-[#7d5719]">
                    <Trash2 className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[0.86rem] font-semibold text-ink-strong">
                      Clear research data
                    </h3>
                    <p className="mt-0.5 text-[0.79rem] leading-relaxed text-muted-foreground">
                      Removes investigations, retrieved literature, hypotheses, evaluations, saved
                      discoveries and saved papers. Preferences and profile name are kept.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setConfirmClear(true)}
                  disabled={
                    state.investigations.length === 0 &&
                    state.saved.length === 0 &&
                    state.papers.length === 0
                  }
                  className="shrink-0 self-start border-red-line text-red hover:bg-red-soft sm:self-auto"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  Clear research data
                </Button>
              </div>

              <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:p-5">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-red-soft text-red">
                    <RotateCcw className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[0.86rem] font-semibold text-ink-strong">
                      Reset everything
                    </h3>
                    <p className="mt-0.5 text-[0.79rem] leading-relaxed text-muted-foreground">
                      Restores Serendipity to defaults in this browser: research data, preferences
                      and display name. Sidebar and panel layout are stored separately and kept.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => setConfirmReset(true)}
                  className="shrink-0 self-start sm:self-auto"
                >
                  <RotateCcw className="size-4" aria-hidden="true" />
                  Reset everything
                </Button>
              </div>
            </div>
          </section>
        </div>

        {/* Storage & honesty sidebar */}
        <aside className="space-y-5 lg:sticky lg:top-[84px]">
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[0_22px_46px_-42px_rgba(18,39,28,0.55)]">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex size-8 items-center justify-center rounded-xl bg-sage-soft text-sage-ink">
                <HardDrive className="size-4" aria-hidden="true" />
              </span>
              <h2 className="font-serif text-[1.12rem] font-medium text-ink-strong">
                Local storage
              </h2>
            </div>
            <p className="mt-4 font-serif text-[1.9rem] leading-none font-medium text-ink-strong">
              {formatBytes(storageBytes)}
            </p>
            <p className="mt-1.5 text-[0.74rem] text-muted-foreground">
              Used by Serendipity in this browser&apos;s localStorage
            </p>

            <dl className="mt-4 space-y-2.5 border-t border-line-soft pt-3.5 text-[0.8rem]">
              <StorageRow
                icon={FlaskConical}
                label="Investigations"
                value={state.investigations.length}
              />
              <StorageRow icon={Bookmark} label="Saved discoveries" value={state.saved.length} />
              <StorageRow icon={FileText} label="Saved papers" value={state.papers.length} />
            </dl>

            <p className="mt-4 border-t border-line-soft pt-3 text-[0.72rem] leading-relaxed text-muted-foreground">
              Research data and preferences are stored under{" "}
              <code className="rounded border border-line bg-surface-2 px-1 py-0.5 text-[0.68rem] text-ink-soft">
                serendipity.v1
              </code>
              . Sidebar and context-panel layout use{" "}
              <code className="rounded border border-line bg-surface-2 px-1 py-0.5 text-[0.68rem] text-ink-soft">
                serendipity.ui.v1
              </code>
              .
            </p>
          </section>

          <Notice tone="neutral" icon={Info} title="No account, no cloud sync">
            <div className="space-y-2">
              <p>
                Everything here lives in this browser. Clearing site data, using another browser
                or switching devices will not carry your workspace over. Exporting JSON is the only
                backup.
              </p>
              <p>
                Research prompts are sent to your configured backend for OpenAlex retrieval and AI
                generation; hypotheses and evaluations remain AI-generated leads, not proof.{" "}
                <Link
                  to="/sources"
                  className="font-semibold text-ink-strong underline decoration-olive/60 underline-offset-2 hover:decoration-olive"
                >
                  Review research sources
                </Link>
                .
              </p>
            </div>
          </Notice>
        </aside>
      </div>

      <Dialog open={confirmClear} onOpenChange={setConfirmClear}>
        <DialogContent className="border-line bg-surface">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl text-ink-strong">
              Clear local research data?
            </DialogTitle>
            <DialogDescription className="leading-relaxed text-ink-soft">
              This permanently removes {state.investigations.length} investigation
              {state.investigations.length === 1 ? "" : "s"}, {state.saved.length} saved discover
              {state.saved.length === 1 ? "y" : "ies"} and {state.papers.length} saved paper
              {state.papers.length === 1 ? "" : "s"} from this browser. Preferences and your display
              name are kept. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmClear(false)}>
              Keep data
            </Button>
            <Button variant="destructive" onClick={handleClearResearch}>
              <Trash2 className="size-4" aria-hidden="true" />
              Yes, clear research data
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmReset} onOpenChange={setConfirmReset}>
        <DialogContent className="border-line bg-surface">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl text-ink-strong">
              Reset everything?
            </DialogTitle>
            <DialogDescription className="leading-relaxed text-ink-soft">
              This permanently removes all research data plus your workspace preferences and
              display name, restoring Serendipity&apos;s defaults in this browser. Sidebar and
              context-panel layout are stored separately and are not changed. This cannot be
              undone — export a JSON backup first if you want to keep anything.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmReset(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleResetAll}>
              <RotateCcw className="size-4" aria-hidden="true" />
              Yes, reset everything
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
