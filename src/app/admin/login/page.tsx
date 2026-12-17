import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Wordmark } from "@/components/store/header";
import { getAdmin } from "@/lib/auth";
import { LoginForm } from "./form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getAdmin()) redirect("/admin");
  return (
    <main className="grid min-h-dvh place-items-center px-5">
      <div className="enter w-full max-w-sm">
        <Wordmark />
        <h1 className="text-title mt-8 mb-8">Sign in</h1>
        <LoginForm />
      </div>
    </main>
  );
}
