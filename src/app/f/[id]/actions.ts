"use server";
import { submitPublicForm } from "@/lib/public-forms";

export type FormState = { error?: string; done?: boolean };

export async function submitForm(id: string, _prev: FormState | undefined, fd: FormData): Promise<FormState> {
  const answers: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (k.startsWith("q:") && typeof v === "string") answers[k.slice(2)] = v;
  const r = await submitPublicForm(id, answers, String(fd.get("website") ?? ""));
  return r.ok ? { done: true } : { error: r.error };
}
