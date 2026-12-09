"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  GitBranch,
  Loader2,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SimulatedBadge } from "@/components/common/state-view";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { useAuthSessionStore } from "@/lib/store/auth-session";

const EmailSchema = z.string().email("Enter a valid email address.");

type MagicLinkState = "idle" | "sending" | "sent" | "error";

export default function LoginPage() {
  const router = useRouter();
  const user = useAuthSessionStore((s) => s.user);
  const signInDemo = useAuthSessionStore((s) => s.signInDemo);
  const signInSimulated = useAuthSessionStore((s) => s.signInSimulated);
  const signOut = useAuthSessionStore((s) => s.signOut);

  const [email, setEmail] = useState("");
  const [magicState, setMagicState] = useState<MagicLinkState>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [oauthLoading, setOauthLoading] = useState<"google" | "github" | null>(
    null
  );

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setResendSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendSeconds]);

  const handleDemoEntry = () => {
    signInDemo();
    toast.success("Demo Mode enabled — projects live locally in IndexedDB.");
    router.push("/onboarding");
  };

  const handleOAuth = async (provider: "google" | "github") => {
    setErrorMessage(null);
    setOauthLoading(provider);
    await new Promise((resolve) => setTimeout(resolve, 450));
    setOauthLoading(null);

    signInSimulated(provider);
    toast.info(
      `Signed in with ${provider === "github" ? "GitHub" : "Google"} (Simulated).`,
      {
        description:
          provider === "github"
            ? "Public repo import works right away; private repo OAuth activates when Supabase/GitHub App keys are configured."
            : "Configure Supabase env vars to enable live Google OAuth.",
      }
    );
    router.push("/onboarding");
  };

  const handleSendMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = EmailSchema.safeParse(email.trim());
    if (!parsed.success) {
      setMagicState("error");
      setErrorMessage(
        parsed.error.issues[0]?.message ?? "Enter a valid email address."
      );
      return;
    }

    setErrorMessage(null);
    setMagicState("sending");
    await new Promise((resolve) => setTimeout(resolve, 500));

    if (parsed.data.endsWith("@fail.test")) {
      setMagicState("error");
      setErrorMessage(
        "Email provider failed to dispatch code. Check address or continue in Demo Mode."
      );
      toast.error("Magic link failed", {
        description: "Try again or continue without an account.",
      });
      return;
    }

    setMagicState("sent");
    setResendSeconds(30);
    toast.success("Magic code sent (Simulated)", {
      description: `Check ${parsed.data} or click Complete Sign-in below.`,
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="flex h-14 items-center justify-between border-b bg-card px-6">
        <Link
          href="/home"
          className="flex items-center gap-2 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg px-1.5 py-1"
        >
          <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Compass className="size-4" aria-hidden="true" />
          </span>
          <span>Architect 2.0</span>
        </Link>
        <div className="flex items-center gap-2">
          <SimulatedBadge label="Local Demo Mode Ready" />
          <ThemeToggle />
        </div>
      </header>

      <main className="grid flex-1 lg:grid-cols-2">
        {/* Left: Auth Card */}
        <section className="flex items-center justify-center p-6 md:p-10">
          <div className="w-full max-w-md space-y-4">
            {user ? (
              <div
                role="status"
                className="workshop-card flex flex-wrap items-center justify-between gap-3 border-primary/40 bg-accent/60 p-4"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-foreground">
                    Signed in as {user.name}
                  </p>
                  <p className="text-xs text-muted-foreground">{user.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => router.push("/home")}
                  >
                    Go to Home
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={signOut}
                  >
                    Sign out
                  </Button>
                </div>
              </div>
            ) : null}

            <Card className="workshop-card">
              <CardHeader className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-xl font-semibold">
                    Welcome to Architect 2.0
                  </CardTitle>
                  <SimulatedBadge />
                </div>
                <CardDescription>
                  Build agentic apps from plain language, inspect graphs, or edit
                  the full codebase.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4">
                {errorMessage ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
                  >
                    <AlertTriangle
                      className="mt-0.5 size-4 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="flex-1 space-y-1">
                      <p className="font-medium">{errorMessage}</p>
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMessage(null);
                          setMagicState("idle");
                        }}
                        className="underline font-medium"
                      >
                        Dismiss and retry
                      </button>
                    </div>
                  </div>
                ) : null}

                <div className="space-y-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={oauthLoading !== null}
                    onClick={() => void handleOAuth("google")}
                    className="h-10 w-full justify-between"
                  >
                    <span className="inline-flex items-center gap-2 font-medium">
                      {oauthLoading === "google" ? (
                        <Loader2
                          className="size-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Mail className="size-4 text-primary" aria-hidden="true" />
                      )}
                      Continue with Google
                    </span>
                    <SimulatedBadge />
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    disabled={oauthLoading !== null}
                    onClick={() => void handleOAuth("github")}
                    className="h-auto w-full justify-between py-2.5"
                  >
                    <span className="flex items-start gap-2 text-left">
                      {oauthLoading === "github" ? (
                        <Loader2
                          className="mt-0.5 size-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <GitBranch
                          className="mt-0.5 size-4 text-primary"
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        <span className="block font-medium">
                          Continue with GitHub
                        </span>
                        <span className="block text-[11px] font-normal text-muted-foreground">
                          Lets you import repos
                        </span>
                      </span>
                    </span>
                    <SimulatedBadge />
                  </Button>
                </div>

                <div className="relative flex items-center py-1">
                  <div className="flex-1 border-t" />
                  <span className="px-3 text-xs text-muted-foreground">or</span>
                  <div className="flex-1 border-t" />
                </div>

                {magicState === "sent" ? (
                  <div className="space-y-3 rounded-lg border bg-accent/50 p-4">
                    <div className="flex items-start gap-2">
                      <CheckCircle2
                        className="mt-0.5 size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <div className="space-y-1 text-xs">
                        <p className="font-semibold text-foreground">
                          Check your inbox
                        </p>
                        <p className="text-muted-foreground">
                          We sent a simulated one-time code to{" "}
                          <span className="font-mono text-foreground">
                            {email}
                          </span>
                          .
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          signInSimulated("email", email.trim());
                          router.push("/onboarding");
                        }}
                      >
                        Complete sign-in
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={resendSeconds > 0}
                        onClick={() => {
                          setResendSeconds(30);
                          toast.info("Magic code resent (Simulated).");
                        }}
                      >
                        {resendSeconds > 0
                          ? `Resend in ${resendSeconds}s`
                          : "Resend code"}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSendMagicLink} className="space-y-2.5">
                    <label
                      htmlFor="magic-email"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      Email address
                    </label>
                    <div className="flex gap-2">
                      <Input
                        id="magic-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@company.com"
                        autoComplete="email"
                      />
                      <Button
                        type="submit"
                        disabled={magicState === "sending"}
                        className="shrink-0"
                      >
                        {magicState === "sending" ? (
                          <>
                            <Loader2
                              className="size-4 animate-spin"
                              aria-hidden="true"
                            />
                            Sending
                          </>
                        ) : (
                          "Send me a code"
                        )}
                      </Button>
                    </div>
                  </form>
                )}

                <div className="space-y-3 border-t pt-4">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleDemoEntry}
                    className="w-full justify-between"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Sparkles className="size-4 text-primary" aria-hidden="true" />
                      Try the demo without an account
                    </span>
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Button>

                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    Demo mode stores projects and encrypted keys locally in your
                    browser (IndexedDB). By continuing, you agree to local-first
                    evaluation terms.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Right: Calm Workshop Product Overview */}
        <section className="hidden lg:flex flex-col justify-center border-l bg-secondary/40 p-12">
          <div className="mx-auto max-w-md space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                One Project · Three Lenses
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-foreground">
                From plain-English idea to inspectable agentic software.
              </h2>
              <p className="text-sm text-muted-foreground">
                Non-technical makers stay in calm Simple Mode while engineers
                switch losslessly into Studio Graphs or full Code &amp; Terminal.
              </p>
            </div>

            <div className="space-y-3">
              <div className="workshop-card p-4">
                <p className="text-sm font-semibold">1. Simple Lens</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Plan cards, friendly progress stages, and one-click preview —
                  zero files or terminals in your way.
                </p>
              </div>
              <div className="workshop-card p-4">
                <p className="text-sm font-semibold">2. Studio Lens</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Visual multi-agent flow, framework codegen (LangGraph, CrewAI,
                  AutoGen), and guardrail inspection.
                </p>
              </div>
              <div className="workshop-card p-4">
                <p className="text-sm font-semibold">3. Code Lens</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Monaco editor, diffs, GitHub branches/PRs, and token bucket
                  controls.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-lg border bg-card p-3.5 text-xs text-muted-foreground">
              <ShieldCheck
                className="mt-0.5 size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <span>
                <strong className="text-foreground">Zero-server-secret BYOK:</strong>{" "}
                API keys are encrypted in your browser with AES-GCM and never
                sent to Architect servers.
              </span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
