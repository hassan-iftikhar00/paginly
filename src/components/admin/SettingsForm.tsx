"use client";

import { useActionState, useState } from "react";
import { saveSettingsAction, type FormState } from "@/app/admin/actions";
import { readableOn } from "@/lib/color";

export type SettingsValues = {
  id: string;
  name: string;
  brand_color: string;
  welcome_message: string;
  fallback_text: string;
  suggested_questions: string[];
};

const field = "min-h-12 w-full rounded-xl border border-line bg-white px-4 text-[16px] outline-none focus:border-brand";

function Label({ htmlFor, children, hint }: { htmlFor: string; children: React.ReactNode; hint?: string }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="text-[15px] font-semibold">
        {children}
      </label>
      {hint && <p className="mt-0.5 text-[14px] leading-snug text-muted">{hint}</p>}
    </div>
  );
}

export function SettingsForm({ values }: { values: SettingsValues }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveSettingsAction, null);
  const [color, setColor] = useState(values.brand_color.toLowerCase());

  return (
    <form action={action} className="grid gap-5">
      <input type="hidden" name="tenantId" value={values.id} />

      <div className="grid gap-1.5">
        <Label htmlFor="name" hint="Shown at the top of the chat.">
          Business name
        </Label>
        <input id="name" name="name" required maxLength={80} defaultValue={values.name} className={field} />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="brand_color" hint="Used for the chat button, header and your visitors' messages.">
          Brand colour
        </Label>
        <div className="flex flex-wrap items-center gap-4">
          <input
            id="brand_color"
            name="brand_color"
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="h-12 w-20 cursor-pointer rounded-xl border border-line bg-white p-1"
          />
          <span className="font-mono text-[14px] text-muted">{color}</span>
          <span
            className="inline-flex min-h-10 items-center rounded-full px-4 text-[14px] font-semibold"
            style={{ background: color, color: readableOn(color) }}
          >
            Preview
          </span>
        </div>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="welcome_message" hint="The first message in the chat.">
          Welcome message
        </Label>
        <textarea
          id="welcome_message"
          name="welcome_message"
          required
          maxLength={300}
          rows={3}
          defaultValue={values.welcome_message}
          className={`${field} py-3 leading-snug`}
        />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="fallback_text" hint="What the assistant says when the answer is not in your documents.">
          I do not know message
        </Label>
        <textarea
          id="fallback_text"
          name="fallback_text"
          required
          maxLength={300}
          rows={3}
          defaultValue={values.fallback_text}
          className={`${field} py-3 leading-snug`}
        />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="suggested_questions" hint="Up to 4 tappable questions under the welcome message. One per line.">
          Starter questions
        </Label>
        <textarea
          id="suggested_questions"
          name="suggested_questions"
          rows={4}
          defaultValue={values.suggested_questions.join("\n")}
          className={`${field} py-3 leading-snug`}
        />
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className="min-h-12 rounded-full bg-brand px-6 text-[16px] font-semibold text-white transition-colors hover:bg-brand-deep disabled:opacity-60"
        >
          {pending ? "Saving..." : "Save settings"}
        </button>
        {state && (
          <p
            role={state.ok ? "status" : "alert"}
            className={`rounded-xl px-4 py-2.5 text-[15px] leading-snug ${state.ok ? "bg-brand-soft text-brand-deep" : "bg-sun-soft"}`}
          >
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}
