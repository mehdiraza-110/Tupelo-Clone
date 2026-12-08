"use server";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { allow, clientIp, exhausted } from "@/lib/rate-limit";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { createSession, destroySession } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";

const Input = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) });

export async function login(_: { error?: string; email?: string } | undefined, form: FormData) {
  const typed = String(form.get("email") ?? "");
  const parsed = Input.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: "Enter a valid email and password.", email: typed };
  // 30 attempts per 15 min per IP; 5 FAILED attempts per 15 min per account (so a legit user isn't locked out by their own successful logins).
  const ip = clientIp(await headers());
  if (!(await allow(`login:ip:${ip}`, 30, 900)) || (await exhausted(`login:fail:${parsed.data.email}`, 5, 900))) return { error: "Too many sign-in attempts. Try again in a few minutes.", email: typed };
  const db = await getDb();
  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, parsed.data.email));
  // Same message for unknown email and wrong password.
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    await allow(`login:fail:${parsed.data.email}`, 5, 900);
    return { error: "Incorrect email or password.", email: typed };
  }
  await createSession(user.id);
  redirect("/dashboard");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
