"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  CornerDownLeft,
  Send,
  Slash,
  Sparkles,
  Square,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ClarifyingQuestion } from "@/lib/harness/plan-generator";
import { cn } from "@/lib/utils";
import type { Lens } from "@/types/lens";
import type { ProjectMessage } from "@/types/project";

interface QuestionsPayload {
  questions: ClarifyingQuestion[];
  answered?: boolean;
  skipped?: boolean;
}

const SLASH_COMMANDS = [
  { cmd: "/plan", hint: "Regenerate the 4-card plan" },
  { cmd: "/fix", hint: "Diagnose and fix preview errors" },
  { cmd: "/explain", hint: "Explain how the agents work" },
  { cmd: "/undo", hint: "Restore previous version" },
];

export function ChatPanel({
  messages,
  lens,
  streaming,
  onSendMessage,
  onStopStream,
  onAnswerQuestions,
  onSkipQuestions,
  composerRef,
}: {
  messages: ProjectMessage[];
  lens: Lens;
  streaming: boolean;
  onSendMessage: (text: string) => Promise<void>;
  onStopStream: () => void;
  onAnswerQuestions: (
    msgId: string,
    answers: Record<string, string>
  ) => Promise<void>;
  onSkipQuestions: (msgId: string) => Promise<void>;
  composerRef?: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const [draft, setDraft] = useState("");
  const [showSlash, setShowSlash] = useState(false);
  const [answersByMsg, setAnswersByMsg] = useState<
    Record<string, Record<string, string>>
  >({});
  const [otherInputs, setOtherInputs] = useState<Record<string, string>>({});

  const estimatedTokens = Math.max(12, Math.ceil(draft.trim().length / 4));

  const submit = async () => {
    const clean = draft.trim();
    if (!clean || streaming) return;
    setDraft("");
    setShowSlash(false);
    await onSendMessage(clean);
  };

  return (
    <div className="flex h-full min-h-[460px] flex-col rounded-xl border bg-card">
      <div className="flex items-center justify-between border-b px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-primary" aria-hidden="true" />
          <span className="text-xs font-semibold">Conversation</span>
        </div>
        <Badge variant="outline" className="text-[10px] capitalize">
          {lens} lens
        </Badge>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
        {messages.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            Ask a question, refine the plan, or tell Architect what to change.
          </p>
        ) : (
          messages.map((msg) => {
            if (msg.kind === "questions" && msg.payloadJson) {
              let parsed: QuestionsPayload | null = null;
              try {
                parsed = JSON.parse(msg.payloadJson) as QuestionsPayload;
              } catch {
                parsed = null;
              }
              if (parsed) {
                const msgAnswers = answersByMsg[msg.id] ?? {};
                const resolved = Boolean(parsed.answered || parsed.skipped);
                return (
                  <div
                    key={msg.id}
                    className="space-y-3 rounded-xl border border-primary/30 bg-accent/40 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-foreground">
                        {msg.content}
                      </p>
                      {resolved ? (
                        <Badge variant="secondary" className="text-[10px]">
                          {parsed.skipped ? "Skipped" : "Confirmed"}
                        </Badge>
                      ) : null}
                    </div>

                    <div className="space-y-3">
                      {parsed.questions.slice(0, 3).map((q, idx) => {
                        const chosen = msgAnswers[q.id];
                        return (
                          <div key={q.id} className="space-y-1.5">
                            <p className="text-xs font-medium text-foreground">
                              {idx + 1}. {q.question}
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {q.options.map((opt) => (
                                <button
                                  key={opt}
                                  type="button"
                                  disabled={resolved}
                                  onClick={() =>
                                    setAnswersByMsg((prev) => ({
                                      ...prev,
                                      [msg.id]: {
                                        ...(prev[msg.id] ?? {}),
                                        [q.id]: opt,
                                      },
                                    }))
                                  }
                                  className={cn(
                                    "rounded-full border px-2.5 py-1 text-[11px] transition-colors",
                                    chosen === opt
                                      ? "border-primary bg-primary text-primary-foreground"
                                      : "bg-card text-foreground hover:border-primary/60",
                                    resolved && "opacity-75"
                                  )}
                                >
                                  {opt}
                                </button>
                              ))}
                            </div>
                            {!resolved ? (
                              <Input
                                aria-label={`Other answer for ${q.question}`}
                                value={otherInputs[q.id] ?? ""}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setOtherInputs((prev) => ({
                                    ...prev,
                                    [q.id]: val,
                                  }));
                                  if (val.trim()) {
                                    setAnswersByMsg((prev) => ({
                                      ...prev,
                                      [msg.id]: {
                                        ...(prev[msg.id] ?? {}),
                                        [q.id]: val.trim(),
                                      },
                                    }));
                                  }
                                }}
                                placeholder="Or type another answer..."
                                className="h-7 text-xs"
                              />
                            ) : null}
                          </div>
                        );
                      })}
                    </div>

                    {!resolved ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5">
                        <Button
                          type="button"
                          size="xs"
                          variant="ghost"
                          onClick={() => void onSkipQuestions(msg.id)}
                        >
                          Skip, you decide
                        </Button>
                        <Button
                          type="button"
                          size="xs"
                          onClick={() =>
                            void onAnswerQuestions(msg.id, msgAnswers)
                          }
                          className="gap-1"
                        >
                          <Check className="size-3" aria-hidden="true" />
                          <span>Generate plan</span>
                        </Button>
                      </div>
                    ) : null}
                  </div>
                );
              }
            }

            if (msg.kind === "error") {
              return (
                <div
                  key={msg.id}
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs"
                >
                  <AlertTriangle
                    className="mt-0.5 size-4 shrink-0 text-destructive"
                    aria-hidden="true"
                  />
                  <div className="flex-1 space-y-1">
                    <p className="text-foreground">{msg.content}</p>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => void onSendMessage(`/fix ${msg.content}`)}
                    >
                      Fix it
                    </Button>
                  </div>
                </div>
              );
            }

            const isUser = msg.role === "user";
            return (
              <div
                key={msg.id}
                className={cn(
                  "rounded-xl px-3.5 py-2.5 text-xs leading-relaxed",
                  isUser
                    ? "ml-6 bg-primary text-primary-foreground"
                    : "mr-4 border bg-secondary/50 text-foreground"
                )}
              >
                <p className="whitespace-pre-wrap">{msg.content}</p>
                {lens === "code" && !isUser ? (
                  <p className="mt-1.5 font-mono text-[10px] opacity-75">
                    refs: index.html · AGENTS.md
                  </p>
                ) : null}
              </div>
            );
          })
        )}
      </div>

      {/* Composer */}
      <div className="border-t p-3 space-y-2">
        {showSlash ? (
          <div className="grid grid-cols-2 gap-1 rounded-lg border bg-popover p-1.5 text-xs">
            {SLASH_COMMANDS.map((item) => (
              <button
                key={item.cmd}
                type="button"
                onClick={() => {
                  setDraft(`${item.cmd} `);
                  setShowSlash(false);
                  composerRef?.current?.focus();
                }}
                className="flex flex-col rounded-md px-2 py-1 text-left hover:bg-accent"
              >
                <span className="font-mono font-semibold text-primary">
                  {item.cmd}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {item.hint}
                </span>
              </button>
            ))}
          </div>
        ) : null}

        <textarea
          ref={composerRef}
          aria-label="Workspace chat composer"
          rows={2}
          value={draft}
          onChange={(e) => {
            const val = e.target.value;
            setDraft(val);
            setShowSlash(val.startsWith("/"));
          }}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              void submit();
            }
          }}
          placeholder="Ask to change anything, or type / for commands..."
          className="w-full resize-none rounded-lg border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              aria-label="Toggle slash commands"
              onClick={() => setShowSlash((v) => !v)}
            >
              <Slash className="size-3.5" aria-hidden="true" />
            </Button>
            <span className="font-mono text-[10px] text-muted-foreground">
              ~{estimatedTokens} tok
            </span>
          </div>

          {streaming ? (
            <Button
              type="button"
              size="xs"
              variant="destructive"
              onClick={onStopStream}
            >
              <Square className="size-3" aria-hidden="true" />
              <span>Stop</span>
            </Button>
          ) : (
            <Button
              type="button"
              size="xs"
              disabled={!draft.trim()}
              onClick={() => void submit()}
              className="gap-1"
            >
              <Send className="size-3" aria-hidden="true" />
              <span>Send</span>
              <CornerDownLeft className="size-3 opacity-70" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
