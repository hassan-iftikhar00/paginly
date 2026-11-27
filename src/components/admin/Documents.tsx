"use client";

import { useRef, useState } from "react";
import {
  abandonUploadAction,
  finishUploadAction,
  removeDocumentAction,
  startUploadAction,
} from "@/app/admin/actions";
import { FileIcon } from "@/components/chat/icons";
import { putFile } from "@/lib/put-file";

export type DocRow = {
  id: string;
  filename: string;
  status: "pending" | "processing" | "ready" | "failed";
  page_count: number | null;
  byte_size: number | null;
  error: string | null;
  created_at: string;
};

const MAX_BYTES = 5 * 1024 * 1024;

function size(bytes: number | null): string {
  if (!bytes) return "";
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

// Fixed timezone so the server render and the browser render print the same text.
function day(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });
}

type Progress = { filename: string; step: "upload" | "read"; pct: number; index: number; total: number };

export function Documents({ tenantId, documents }: { tenantId: string; documents: DocRow[] }) {
  const [progress, setProgress] = useState<Progress | null>(null);
  const [messages, setMessages] = useState<{ kind: "ok" | "error"; text: string }[]>([]);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);

  async function uploadAll(files: File[]) {
    if (busyRef.current || files.length === 0) return;
    busyRef.current = true;
    setMessages([]);
    const out: { kind: "ok" | "error"; text: string }[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const at = { filename: file.name, index: i + 1, total: files.length };
      if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") {
        out.push({ kind: "error", text: `${file.name}: please choose a PDF file.` });
        continue;
      }
      if (file.size === 0 || file.size > MAX_BYTES) {
        out.push({ kind: "error", text: `${file.name}: ${file.size === 0 ? "this file looks empty." : "this file is larger than 5 MB."}` });
        continue;
      }

      setProgress({ ...at, step: "upload", pct: 0 });
      const start = await startUploadAction(tenantId, file.name, file.size);
      if (!start.ok) {
        out.push({ kind: "error", text: `${file.name}: ${start.message}` });
        continue;
      }
      try {
        await putFile(start.url, file, (pct) => setProgress({ ...at, step: "upload", pct }));
      } catch {
        await abandonUploadAction(tenantId, start.documentId);
        out.push({ kind: "error", text: `${file.name}: the upload did not finish. Check your connection and try again.` });
        continue;
      }
      setProgress({ ...at, step: "read", pct: 100 });
      const done = await finishUploadAction(tenantId, start.documentId);
      out.push(
        done.ok
          ? { kind: "ok", text: `${file.name}: added (${done.pages} ${done.pages === 1 ? "page" : "pages"}, ${done.chunks} searchable pieces).` }
          : { kind: "error", text: `${file.name}: ${done.message}` },
      );
    }

    setProgress(null);
    setMessages(out);
    busyRef.current = false;
    if (inputRef.current) inputRef.current.value = "";
  }

  async function remove(documentId: string) {
    setRemoving(documentId);
    setConfirmId(null);
    const r = await removeDocumentAction(tenantId, documentId);
    setRemoving(null);
    setMessages([r.ok ? { kind: "ok", text: "Document removed." } : { kind: "error", text: r.message }]);
  }

  const uploading = progress !== null;

  return (
    <div>
      {documents.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line px-5 py-8 text-center text-[15px] text-muted">
          No documents yet. Add a PDF and the assistant can start answering from it.
        </p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
          {documents.map((d) => (
            <li key={d.id} className="grid gap-3 bg-white px-4 py-4 sm:flex sm:items-center sm:gap-4">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
                  <FileIcon className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="break-words text-[16px] font-semibold leading-snug">{d.filename}</p>
                  <p className="mt-0.5 text-[14px] leading-snug text-muted">
                    {[
                      d.page_count ? `${d.page_count} ${d.page_count === 1 ? "page" : "pages"}` : null,
                      size(d.byte_size) || null,
                      `added ${day(d.created_at)}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {d.status === "failed" && d.error && <p className="mt-1 text-[14px] leading-snug">{d.error}</p>}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                <span
                  className={`inline-flex min-h-8 items-center rounded-full px-3 text-[13px] font-semibold ${
                    d.status === "ready" ? "bg-brand-soft text-brand-deep" : d.status === "failed" ? "bg-sun-soft" : "bg-line/60 text-muted"
                  }`}
                >
                  {d.status === "ready" ? "Ready" : d.status === "failed" ? "Failed" : "Reading"}
                </span>
                {confirmId === d.id ? (
                  <>
                    <button
                      type="button"
                      onClick={() => remove(d.id)}
                      className="min-h-10 rounded-full bg-ink px-4 text-[14px] font-semibold text-white transition-colors hover:bg-brand-deep"
                    >
                      Yes, remove
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmId(null)}
                      className="min-h-10 rounded-full border border-line bg-white px-4 text-[14px] font-semibold transition-colors hover:bg-brand-mist"
                    >
                      Keep
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={removing === d.id || uploading}
                    onClick={() => setConfirmId(d.id)}
                    aria-label={`Remove ${d.filename}`}
                    className="min-h-10 rounded-full border border-line bg-white px-4 text-[14px] font-semibold transition-colors hover:bg-brand-mist disabled:opacity-50"
                  >
                    {removing === d.id ? "Removing..." : "Remove"}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5">
        <input
          ref={inputRef}
          id="admin-pdf"
          type="file"
          accept="application/pdf,.pdf"
          multiple
          className="peer sr-only"
          disabled={uploading}
          onChange={(e) => uploadAll(Array.from(e.target.files ?? []))}
        />
        <label
          htmlFor="admin-pdf"
          className={`inline-flex min-h-12 cursor-pointer items-center rounded-full bg-brand px-6 text-[16px] font-semibold text-white transition-colors hover:bg-brand-deep peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-brand ${
            uploading ? "pointer-events-none opacity-60" : ""
          }`}
        >
          Add PDFs
        </label>
        <span className="ml-3 text-[14px] text-muted">Up to 5 MB and 30 pages each. Text PDFs only, not scans.</span>
      </div>

      {progress && (
        <div className="mt-4 rounded-2xl border border-line bg-brand-mist px-4 py-4" aria-live="polite">
          <p className="text-[15px] font-semibold">
            {progress.step === "upload" ? "Uploading" : "Reading"} {progress.filename}
            {progress.total > 1 ? ` (${progress.index} of ${progress.total})` : ""}
          </p>
          <div
            className="mt-3 h-2 overflow-hidden rounded-full bg-brand-soft"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.pct}
            aria-label="Upload progress"
          >
            <div
              className={`h-full rounded-full bg-brand transition-[width] duration-300 ${progress.step === "read" ? "animate-pulse" : ""}`}
              style={{ width: `${progress.pct}%` }}
            />
          </div>
          {progress.step === "read" && <p className="mt-2 text-[14px] text-muted">Reading the pages and building the search index. This takes a few seconds.</p>}
        </div>
      )}

      {messages.length > 0 && (
        <ul className="mt-4 grid gap-2" aria-live="polite">
          {messages.map((m, i) => (
            <li
              key={i}
              role={m.kind === "error" ? "alert" : "status"}
              className={`rounded-xl px-4 py-3 text-[15px] leading-snug ${m.kind === "ok" ? "bg-brand-soft text-brand-deep" : "bg-sun-soft"}`}
            >
              {m.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
