import { useState } from "react";
import { Link, Redirect } from "wouter";
import { ArrowRight, UserRound } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export default function Login() {
  const { isAuthenticated, signIn } = useAuth();
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);

  if (isAuthenticated) return <Redirect to="/onboard" replace />;

  async function startSession() {
    setPending(true);
    setError(false);
    try {
      await signIn();
    } catch {
      setError(true);
      setPending(false);
    }
  }

  return (
    <main className="grid min-h-[75vh] place-items-center px-4 py-12">
      <section className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm">
        <UserRound className="mx-auto mb-5 h-10 w-10 rounded-xl bg-blue-500/10 p-2 text-blue-500" />
        <h1 className="text-2xl font-bold tracking-tight">Sign in to WalletWins</h1>
        <p className="mt-2 text-sm text-muted-foreground">Use the local test account to try statement imports.</p>
        <Button disabled={pending} onClick={startSession} className="mt-6 w-full">
          {pending ? "Signing in…" : "Continue as Test User"} <ArrowRight className="h-4 w-4" />
        </Button>
        {error && <p role="alert" className="mt-3 text-sm text-destructive">Allow local storage in this browser and try again.</p>}
        <p className="my-5 text-xs leading-relaxed text-muted-foreground">
          This test session stays in your browser until you sign out. All users share the same data. Use sample statements only.
        </p>
        <Link className="text-sm font-medium hover:underline" href="/">Back to overview</Link>
      </section>
    </main>
  );
}
