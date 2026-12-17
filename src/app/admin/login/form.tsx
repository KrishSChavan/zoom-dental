"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { login } from "./actions";

export function LoginForm() {
  const [error, action, busy] = useActionState(login, null);
  const [email, setEmail] = useState(""); // kept after a failed try
  return (
    <form action={action} className="grid gap-5">
      <Field label="Email" name="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      {error && <p role="alert" className="text-bad">{error}</p>}
      <Button type="submit" size="lg" busy={busy}>{busy ? "Signing in" : "Sign in"}</Button>
    </form>
  );
}
