"use server";
import { headers } from "next/headers";
import { getSignPage, signNda, submitBuyerProfile } from "@/lib/engine";

export type SignState = { error?: string; done?: boolean };

/** Public action: the unguessable token in the URL is the credential. */
export async function submitSigning(token: string, _prev: SignState | undefined, form: FormData): Promise<SignState> {
  const page = await getSignPage(token);
  if (!page) return { error: "This link is no longer valid." };
  const h = await headers();
  const meta = { ip: h.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown", userAgent: (h.get("user-agent") ?? "").slice(0, 300) };

  if (page.needsNda && !page.ndaSigned) {
    if (form.get("agree") !== "on") return { error: "Please confirm you agree to the NDA." };
    const r = await signNda(token, String(form.get("signature") ?? ""), meta);
    if (!r.ok) return { error: r.error };
  }
  if (!page.profileDone) {
    const answers: Record<string, string> = {};
    for (const q of page.questions) answers[q.label] = String(form.get(`q:${q.label}`) ?? "");
    const r = await submitBuyerProfile(token, answers);
    if (!r.ok) return { error: r.error };
  }
  return { done: true };
}
