"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { login } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form className="mt-6 space-y-4" action={action}>
      <Field label="Email"><Input type="email" name="email" placeholder="you@brokerage.com" autoComplete="email" required defaultValue={state?.email} key={state?.email} /></Field>
      <Field label="Password"><Input type="password" name="password" autoComplete="current-password" required /></Field>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <Button type="submit" className="w-full justify-center" disabled={pending}>{pending ? "Signing in..." : "Sign in"}</Button>
    </form>
  );
}
