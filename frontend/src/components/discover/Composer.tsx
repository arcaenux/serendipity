import { ArrowRight, CornerDownLeft } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EXAMPLE_QUESTIONS, LIMIT_OPTIONS } from "@/lib/format";
import { useWorkspace } from "@/lib/hooks";
import { beginInvestigation } from "@/lib/runner";
import { QUESTION_MAX, validateQuestion } from "@/lib/validation";
import { cn } from "@/lib/utils";

interface ComposerProps {
  className?: string;
}

export function Composer({ className }: ComposerProps) {
  const state = useWorkspace();
  const [question, setQuestion] = useState("");
  const [limit, setLimit] = useState<number>(state.prefs.limit);
  const [touched, setTouched] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setLimit(state.prefs.limit);
  }, [state.prefs.limit]);

  const clean = question.trim();
  const error = validateQuestion(question);
  const showError = Boolean(error && (touched || attempted));
  const count = clean.length;

  const limitOptions = Array.from(new Set<number>([...LIMIT_OPTIONS, limit])).sort((a, b) => a - b);

  const handleSubmit = (event?: FormEvent) => {
    event?.preventDefault();
    setAttempted(true);
    if (error) {
      textareaRef.current?.focus();
      return;
    }
    beginInvestigation(clean, limit);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      handleSubmit();
    }
  };

  return (
    <form
      id="composer"
      onSubmit={handleSubmit}
      noValidate
      aria-label="Start an investigation"
      className={cn(
        "rounded-[4px] border border-line bg-surface",
        className
      )}
    >
      <div className="flex items-center justify-between border-b border-line-soft bg-[#f7f7f7] px-4 py-2">
        <span className="font-mono text-[11px] font-semibold tracking-wider text-ink-strong uppercase">
          QUERY_INPUT
        </span>
        <span
          className={cn(
            "font-mono text-[11px] tabular-nums",
            count > QUESTION_MAX ? "font-semibold text-red" : "text-muted-foreground"
          )}
        >
          {count} / {QUESTION_MAX}
        </span>
      </div>

      <div className="p-4">
        <Textarea
          ref={textareaRef}
          id="research-question"
          name="question"
          aria-label="Your question"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onBlur={() => setTouched(true)}
          onKeyDown={handleKeyDown}
          rows={3}
          placeholder="Enter research question (e.g. How do circadian rhythms influence creative problem solving?)"
          aria-invalid={showError}
          aria-describedby={showError ? "question-error" : undefined}
          className={cn(
            "min-h-[84px] resize-none border-0 bg-transparent p-0 text-[14.5px] leading-relaxed text-ink-strong shadow-none placeholder:text-muted-foreground/75 focus-visible:ring-0",
            showError && "text-red"
          )}
        />

        {showError && (
          <p id="question-error" className="mt-2 font-mono text-xs text-red" aria-live="polite">
            {error}
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-1.5">
          {EXAMPLE_QUESTIONS.map((example) => (
            <button
              key={example}
              type="button"
              aria-label={`Use example question: ${example}`}
              onClick={() => {
                setQuestion(example);
                setTouched(false);
                setAttempted(false);
                textareaRef.current?.focus();
              }}
              className="rounded-[3px] border border-line bg-[#f7f7f7] px-2 py-1 text-left text-[11.5px] text-ink-soft transition-colors hover:border-[#1e2124] hover:bg-white hover:text-ink-strong"
            >
              {example}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-[#f7f7f7] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-medium text-muted-foreground uppercase">
            MAX_WORKS:
          </span>
          <Select value={String(limit)} onValueChange={(v) => setLimit(Number(v))}>
            <SelectTrigger
              id="research-limit"
              className="h-7 w-[104px] rounded-[3px] border-line bg-white px-2 font-mono text-xs text-ink-strong shadow-none"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {limitOptions.map((option) => (
                <SelectItem key={option} value={String(option)} className="font-mono text-xs">
                  {option} works
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-1 font-mono text-[10.5px] text-muted-foreground sm:inline-flex">
            <CornerDownLeft className="size-3" aria-hidden="true" />
            CTRL+ENTER
          </span>
          <Button
            type="submit"
            size="sm"
            aria-label="Start investigation"
            className="h-8 rounded-[4px] bg-[#1e2124] px-3.5 font-mono text-[11px] font-semibold tracking-wider text-white uppercase hover:bg-[#111315]"
          >
            Execute Pipeline
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </form>
  );
}
