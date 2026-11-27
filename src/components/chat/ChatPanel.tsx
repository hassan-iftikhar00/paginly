"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { readableOn } from "@/lib/color";
import type { PublicConfig } from "@/lib/public-config";
import { CloseIcon, FileIcon, RetryIcon, SendIcon } from "@/components/chat/icons";

type Source = { filename: string; page: number };
type Msg = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  kind: "text" | "notice" | "error";
};

const MAX_CHARS = 500;
const uid = () => Math.random().toString(36).slice(2, 10);

function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase();
}

export function ChatPanel({
  widgetKey,
  config,
  variant,
}: {
  widgetKey: string;
  config: PublicConfig;
  variant: "widget" | "page";
}) {
  const brand = config.brandColor;
  const docsWord = config.expiresAt ? "this document" : "our documents"; // trials have one PDF
  const brandFg = readableOn(brand);

  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);

  const messagesRef = useRef<Msg[]>([]);
  const busyRef = useRef(false);
  const blockedRef = useRef<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const push = useCallback((m: Msg) => {
    messagesRef.current = [...messagesRef.current, m];
    setMessages(messagesRef.current);
  }, []);

  const send = useCallback(
    async (raw: string) => {
      const q = raw.trim().slice(0, MAX_CHARS);
      if (!q || busyRef.current || blockedRef.current) return;

      push({ id: uid(), role: "user", content: q, kind: "text" });
      setInput("");
      busyRef.current = true;
      setBusy(true);

      // Only real conversation goes back to the server, not our own notices and errors.
      const history = messagesRef.current
        .filter((m) => m.kind === "text")
        .slice(-9)
        .map((m) => ({ role: m.role, content: m.content.slice(0, 1500) }));

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ key: widgetKey, messages: history }),
        });
        const data = await res.json().catch(() => ({}));

        if (res.ok) {
          push({
            id: uid(),
            role: "assistant",
            content: String(data.answer ?? ""),
            sources: Array.isArray(data.sources) ? data.sources : [],
            kind: "text",
          });
          if (typeof data.remaining === "number") setRemaining(data.remaining);
        } else if (res.status === 429) {
          const msg = data.message ?? "You have reached today's limit. Please come back tomorrow.";
          blockedRef.current = msg;
          setBlocked(msg);
          setRemaining(0);
        } else if (res.status === 404) {
          push({
            id: uid(),
            role: "assistant",
            content: "This chat is no longer available.",
            kind: "notice",
          });
          blockedRef.current = "This chat is no longer available.";
          setBlocked("This chat is no longer available.");
        } else if (res.status === 400) {
          push({
            id: uid(),
            role: "assistant",
            content: data.message ?? "Sorry, I could not read that. Please try rephrasing.",
            kind: "notice",
          });
        } else {
          push({
            id: uid(),
            role: "assistant",
            content: data.message ?? "The assistant is having trouble right now. Please try again.",
            kind: "error",
          });
        }
      } catch {
        push({
          id: uid(),
          role: "assistant",
          content: "Could not reach the assistant. Check your connection and try again.",
          kind: "error",
        });
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [push, widgetKey],
  );

  // Retry resends the last question the visitor asked.
  const retry = useCallback(() => {
    const all = messagesRef.current;
    const lastUser = [...all].reverse().find((m) => m.role === "user" && m.kind === "text");
    if (!lastUser) return;
    messagesRef.current = all.filter((m) => m.kind !== "error" && m.id !== lastUser.id);
    setMessages(messagesRef.current);
    void send(lastUser.content);
  }, [send]);

  // Talk to widget.js on the host page (open, ask, close). Only the direct parent is trusted.
  useEffect(() => {
    if (variant !== "widget") return;
    const onMessage = (e: MessageEvent) => {
      if (e.source !== window.parent) return;
      const d = e.data as { source?: string; type?: string; text?: unknown } | null;
      if (!d || d.source !== "paginly") return;
      if (d.type === "ask" && typeof d.text === "string") void send(d.text);
      if (d.type === "focus") inputRef.current?.focus();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") window.parent.postMessage({ source: "paginly", type: "close" }, "*");
    };
    window.addEventListener("message", onMessage);
    document.addEventListener("keydown", onKey);
    window.parent.postMessage({ source: "paginly", type: "ready" }, "*");
    return () => {
      window.removeEventListener("message", onMessage);
      document.removeEventListener("keydown", onKey);
    };
  }, [variant, send]);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ top: el.scrollHeight, behavior: reduce ? "auto" : "smooth" });
  }, [messages, busy]);

  const growInput = (el: HTMLTextAreaElement) => {
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  };

  const showChips = messages.length === 0 && config.suggestedQuestions.length > 0;
  const nearLimit = input.length > MAX_CHARS - 80;

  return (
    <div
      className={`flex flex-col bg-white text-ink ${variant === "widget" ? "h-dvh" : "h-full"}`}
      style={{ "--brand": brand, "--brand-fg": brandFg } as React.CSSProperties}
    >
      <header className="flex items-center gap-3 bg-(--brand) px-4 py-3.5 text-(--brand-fg)">
        <div
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-full bg-(--brand-fg)/15 font-display text-[15px] font-semibold"
        >
          {initials(config.name)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[17px] font-semibold leading-tight">{config.name}</p>
          <p className="truncate text-[13px] leading-tight opacity-85">Answers from {docsWord}</p>
        </div>
        {variant === "widget" && (
          <button
            type="button"
            aria-label="Close chat"
            onClick={() => window.parent.postMessage({ source: "paginly", type: "close" }, "*")}
            className="grid size-10 shrink-0 place-items-center rounded-full transition-colors hover:bg-(--brand-fg)/15 focus-visible:outline-(--brand-fg)"
          >
            <CloseIcon className="size-5" />
          </button>
        )}
      </header>

      <div
        ref={listRef}
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        className="scroll-quiet flex-1 space-y-4 overflow-y-auto bg-white px-4 py-5"
      >
        <Bubble role="assistant">{config.welcomeMessage}</Bubble>

        {showChips && (
          <div className="flex flex-wrap gap-2 pl-0.5" role="group" aria-label="Suggested questions">
            {config.suggestedQuestions.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => void send(q)}
                className="rounded-full border border-(--brand)/35 bg-white px-3.5 py-2 text-left text-[14px] font-medium leading-snug text-(--brand) transition-colors hover:bg-(--brand)/8"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        {messages.map((m) => (
          <div key={m.id} className={`msg-in flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}>
            {m.kind === "text" ? (
              <>
                <Bubble role={m.role}>{m.content}</Bubble>
                {m.role === "assistant" && m.sources && m.sources.length > 0 && <Sources sources={m.sources} />}
              </>
            ) : (
              <div className="max-w-[92%] rounded-xl bg-sun-soft px-3.5 py-2.5 text-[14px] leading-snug text-ink">
                {m.content}
                {m.kind === "error" && (
                  <button
                    type="button"
                    onClick={retry}
                    className="mt-2 flex items-center gap-1.5 font-semibold text-brand-deep underline underline-offset-2"
                  >
                    <RetryIcon className="size-4" /> Try again
                  </button>
                )}
              </div>
            )}
          </div>
        ))}

        {busy && (
          <div className="msg-in flex items-start" aria-label="Assistant is typing" role="status">
            <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-md bg-[color-mix(in_oklab,var(--brand)_9%,white)] px-4 py-3.5">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="typing-dot size-2 rounded-full bg-(--brand)"
                  style={{ animationDelay: `${i * 0.15}s` }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {blocked ? (
        <p className="border-t border-line bg-sun-soft px-4 py-3.5 text-[14px] leading-snug">{blocked}</p>
      ) : (
        <form
          className="border-t border-line bg-white px-3 pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
            if (inputRef.current) inputRef.current.style.height = "auto";
          }}
        >
          <div className="flex items-end gap-2 rounded-3xl border border-line bg-brand-mist py-1.5 pl-4 pr-1.5 focus-within:border-(--brand) focus-within:ring-2 focus-within:ring-(--brand)/25">
            <label htmlFor="paginly-input" className="sr-only">
              Your question
            </label>
            <textarea
              id="paginly-input"
              ref={inputRef}
              rows={1}
              value={input}
              maxLength={MAX_CHARS}
              enterKeyHint="send"
              placeholder="Type your question"
              onChange={(e) => {
                setInput(e.target.value);
                growInput(e.target);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void send(input);
                  e.currentTarget.style.height = "auto";
                }
              }}
              className="max-h-[120px] min-h-[36px] flex-1 resize-none self-center bg-transparent py-1.5 text-[16px] leading-snug text-ink placeholder:text-muted/80 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Send question"
              disabled={busy || input.trim().length === 0}
              className="grid size-10 shrink-0 place-items-center rounded-full bg-(--brand) text-(--brand-fg) transition-opacity disabled:opacity-35"
            >
              <SendIcon className="size-5" />
            </button>
          </div>
          <div className="flex h-5 items-center justify-end pr-3 text-[12px] text-muted">
            {nearLimit && (
              <span>
                {input.length}/{MAX_CHARS}
              </span>
            )}
          </div>
        </form>
      )}

      <footer className="flex items-center justify-between gap-3 border-t border-line bg-brand-mist px-4 py-2 text-[12px] text-muted">
        <span className="truncate">
          {remaining !== null && remaining <= 5
            ? `${remaining} ${remaining === 1 ? "message" : "messages"} left today`
            : `Answers only from ${docsWord}`}
        </span>
        <a
          href={config.poweredBy.url}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 font-medium text-ink underline-offset-2 hover:underline"
        >
          Powered by {config.poweredBy.label}
        </a>
      </footer>
    </div>
  );
}

function Bubble({ role, children }: { role: "user" | "assistant"; children: React.ReactNode }) {
  return role === "user" ? (
    <div className="max-w-[86%] whitespace-pre-wrap break-words rounded-2xl rounded-tr-md bg-(--brand) px-3.5 py-2.5 text-[15px] leading-relaxed text-(--brand-fg)">
      {children}
    </div>
  ) : (
    <div className="max-w-[90%] whitespace-pre-wrap break-words rounded-2xl rounded-tl-md bg-[color-mix(in_oklab,var(--brand)_9%,white)] px-3.5 py-2.5 text-[15px] leading-relaxed text-ink">
      {children}
    </div>
  );
}

function Sources({ sources }: { sources: Source[] }) {
  return (
    <div className="mt-2 flex max-w-[92%] flex-wrap items-center gap-1.5">
      <span className="text-[12px] font-medium text-muted">Source</span>
      {sources.map((s) => (
        <span
          key={`${s.filename}-${s.page}`}
          className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-white py-1 pl-2 pr-2.5 text-[12.5px] leading-none text-ink"
        >
          <FileIcon className="size-3.5 shrink-0 text-(--brand)" />
          <span className="truncate">{s.filename}</span>
          <span className="shrink-0 font-semibold tabular-nums text-(--brand)">p. {s.page}</span>
        </span>
      ))}
    </div>
  );
}
