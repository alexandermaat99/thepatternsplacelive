"use client";

import { cn } from "@/lib/utils";
import { useTurnstile } from '@/components/turnstile';
import { friendlyAuthError } from '@/lib/auth-errors';
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { useEffect, useState } from "react";

export function ForgotPasswordForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const captcha = useTurnstile();
  const [success, setSuccess] = useState(false);
  // Set when /auth/confirm couldn't use a reset link (expired, already used,
  // or opened in a different browser than the one that requested it).
  const [linkExpired, setLinkExpired] = useState(false);

  useEffect(() => {
    setLinkExpired(new URLSearchParams(window.location.search).get("expired") === "1");
  }, []);
  const [isLoading, setIsLoading] = useState(false);

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    setIsLoading(true);
    setError(null);

    try {
      // The reset link lands on /auth/confirm, which signs the user in and then
      // sends them to the update-password page. /auth/confirm must be in the
      // Supabase Redirect URLs allow-list (Auth > URL Configuration).
      const captchaToken = await captcha.getToken();
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/confirm?next=/auth/update-password`,
        captchaToken,
      });
      if (error) throw error;
      setSuccess(true);
    } catch (error: unknown) {
      setError(error instanceof Error ? friendlyAuthError(error.message) : "An error occurred");
    } finally {
      captcha.reset(); // tokens are single-use
      setIsLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      {success ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Check Your Email</CardTitle>
            <CardDescription>Password reset instructions sent</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              If you registered using your email and password, you will receive
              a password reset email.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Reset Your Password</CardTitle>
            <CardDescription>
              Type in your email and we&apos;ll send you a link to reset your
              password
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleForgotPassword}>
              <div className="flex flex-col gap-6">
                <div className="grid gap-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="m@example.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                {linkExpired && !error && (
                  <p className="text-sm text-amber-600 dark:text-amber-400">
                    That reset link has expired or was already used. Reset links
                    only work once, in the same browser you requested them from.
                    Enter your email to get a new one.
                  </p>
                )}
                {captcha.widget}
                {error && <p className="text-sm text-red-500">{error}</p>}
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {captcha.checking ? "Checking you’re not a bot…" : isLoading ? "Sending..." : "Send reset email"}
                </Button>
              </div>
              <div className="mt-4 text-center text-sm">
                Already have an account?{" "}
                <Link
                  href="/auth/login"
                  className="underline underline-offset-4"
                >
                  Login
                </Link>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
