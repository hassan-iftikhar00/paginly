"use client";

import { useActionState } from "react";
import { loginAction, type FormState } from "@/app/admin/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(loginAction, null);
  return (
    <form action={action} className="mt-6 grid gap-4">
      <div className="grid gap-1.5">
        <label htmlFor="password" className="text-[15px] font-semibold">
          Admin password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoFocus
          autoComplete="current-password"
          aria-describedby={state && !state.ok ? "login-error" : undefined}
          className="min-h-12 rounded-xl border border-line bg-white px-4 text-[16px] outline-none focus:border-brand"
        />
      </div>
      {state && !state.ok && (
        <p id="login-error" role="alert" className="rounded-xl bg-sun-soft px-4 py-3 text-[15px] leading-snug">
          {state.message}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="min-h-12 rounded-full bg-brand px-6 text-[16px] font-semibold text-white transition-colors hover:bg-brand-deep disabled:opacity-60"
      >
        {pending ? "Checking..." : "Sign in"}
      </button>
    </form>
  );
}
