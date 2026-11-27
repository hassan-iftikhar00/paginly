"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  SESSION_COOKIE,
  newSessionValue,
  passwordMatches,
  requireAdmin,
  sessionCookieOptions,
} from "@/lib/admin-auth";
import { abandonUpload, beginUpload, completeUpload, deleteDocument, saveSettings } from "@/lib/admin";
import { ADMIN_LOGIN_LIMIT } from "@/lib/limits";
import { UserFacingError } from "@/lib/errors";
import { clientIp, consume, hashIp } from "@/lib/rate-limit";

// Server actions are public POST endpoints. Each one that changes data checks the admin cookie first.

export type FormState = { ok: boolean; message: string } | null;
export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; message: string };

const id = z.uuid();

async function guard<T>(fn: () => Promise<T>): Promise<ActionResult<T extends object ? T : object>> {
  try {
    await requireAdmin();
    const value = await fn();
    return { ok: true, ...((value ?? {}) as object) } as ActionResult<T extends object ? T : object>;
  } catch (e) {
    if (e instanceof UserFacingError) return { ok: false, message: e.message };
    console.error("admin action failed:", e);
    return { ok: false, message: "Something went wrong. Please try again." };
  }
}

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const password = String(formData.get("password") ?? "");
  const ipHash = hashIp(clientIp({ headers: await headers() }));

  let allowed = true;
  try {
    allowed = (await consume(ipHash, "admin_login", ADMIN_LOGIN_LIMIT)).allowed;
  } catch (e) {
    console.error("admin login limit check failed:", e);
    return { ok: false, message: "Something went wrong. Please try again." };
  }
  if (!allowed) return { ok: false, message: "Too many sign-in attempts today. Please try again tomorrow." };

  if (!passwordMatches(password)) {
    await new Promise((r) => setTimeout(r, 700)); // slows down guessing
    return { ok: false, message: "That password is not right." };
  }

  (await cookies()).set(SESSION_COOKIE, newSessionValue(), sessionCookieOptions);
  redirect("/admin");
}

export async function logoutAction(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/admin");
}

const settingsForm = z.object({ tenantId: id });

export async function saveSettingsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await guard(async () => {
    const { tenantId } = settingsForm.parse({ tenantId: formData.get("tenantId") });
    await saveSettings(tenantId, {
      name: String(formData.get("name") ?? ""),
      brand_color: String(formData.get("brand_color") ?? ""),
      welcome_message: String(formData.get("welcome_message") ?? ""),
      fallback_text: String(formData.get("fallback_text") ?? ""),
      suggested_questions: String(formData.get("suggested_questions") ?? "").split(/\r?\n/),
    });
  });
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/admin");
  return { ok: true, message: "Saved. The chat widget picks this up within a minute." };
}

export async function startUploadAction(
  tenantId: string,
  filename: string,
  size: number,
): Promise<ActionResult<{ documentId: string; url: string }>> {
  return guard(async () => {
    const t = id.parse(tenantId);
    const r = await beginUpload(t, String(filename), Number(size));
    return { documentId: r.documentId, url: r.url };
  });
}

export async function finishUploadAction(
  tenantId: string,
  documentId: string,
): Promise<ActionResult<{ pages: number; chunks: number }>> {
  const result = await guard(() => completeUpload(id.parse(tenantId), id.parse(documentId)));
  revalidatePath("/admin");
  return result;
}

export async function abandonUploadAction(tenantId: string, documentId: string): Promise<ActionResult> {
  const result = await guard(() => abandonUpload(id.parse(tenantId), id.parse(documentId)));
  revalidatePath("/admin");
  return result;
}

export async function removeDocumentAction(tenantId: string, documentId: string): Promise<ActionResult> {
  const result = await guard(() => deleteDocument(id.parse(tenantId), id.parse(documentId)));
  revalidatePath("/admin");
  return result;
}
