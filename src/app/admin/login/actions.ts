"use server";

import { redirect } from "next/navigation";
import { signIn, signOut } from "@/lib/auth";

export async function login(_: string | null, form: FormData): Promise<string | null> {
  const email = form.get("email"), password = form.get("password");
  if (typeof email !== "string" || typeof password !== "string" || password.length > 200) return "Enter your email and password.";
  const r = await signIn(email, password);
  if (!r.ok) return r.error;
  redirect("/admin");
}

export async function logout() {
  await signOut();
  redirect("/admin/login");
}
