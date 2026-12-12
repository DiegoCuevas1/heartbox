"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { API_BASE, apiError, apiFetch } from "@/utils/api";
import { useUserContext } from "@/context/AuthContext";

const headings = {
  "sign-in": "Welcome back",
  "sign-up": "Join your HeartBox",
  "forgot-password": "Reset your password",
  "reset-password": "Choose a new password",
};
const actions = {
  "sign-in": "Sign in",
  "sign-up": "Create account",
  "forgot-password": "Send reset link",
  "reset-password": "Set new password",
};

function destination() {
  const path = new URLSearchParams(window.location.search).get("next");
  if (!path || !path.startsWith("/") || path.startsWith("//"))
    return "/timeline";
  try {
    const target = new URL(path, window.location.origin);
    return target.origin === window.location.origin ? target.href : "/timeline";
  } catch {
    return "/timeline";
  }
}

export default function AuthForm({ mode }: { mode: keyof typeof headings }) {
  const { providers } = useUserContext();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [visible, setVisible] = useState(false);
  const signUp = mode === "sign-up";
  const signIn = mode === "sign-in";
  const reset = mode === "reset-password";
  const forgot = mode === "forgot-password";
  const names: Record<string, string> = {
    google: "Google",
    github: "GitHub",
    facebook: "Facebook",
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const params = new URLSearchParams(window.location.search);
    if (reset) {
      const uid = params.get("uid"),
        token = params.get("token");
      if (!uid || !token)
        return setError("This link is incomplete. Request another reset link.");
      if (data.password !== data.confirm)
        return setError("The passwords don’t match.");
      Object.assign(data, { uid, token });
    }
    setBusy(true);
    setError("");
    const post = (endpoint: string, payload: object) =>
      apiFetch("/api/user/" + endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    let created = false;
    let familyId: string | null = null;
    try {
      const response = await post(mode, data);
      if (!response.ok) return setError(await apiError(response));
      if (reset || forgot) return setDone(true);
      if (signUp) {
        created = true;
        familyId = response.headers.get("X-Family-Id");
        const login = await post("sign-in", {
          email: data.email,
          password: data.password,
        });
        if (!login.ok)
          return setError("Your account is ready. Sign in below to continue.");
      }
      // Start the new session with an empty client router cache.
      window.location.replace(
        signUp ? (familyId ? `/families/${familyId}` : "/families") : destination(),
      );
    } catch {
      setError(
        created
          ? "Your account was created. Please sign in to continue."
          : "Couldn’t reach HeartBox. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (done)
    return (
      <div className="space-y-5" role="status">
        <h1 className="hb-title">
          {forgot ? "Check your inbox" : "Password updated"}
        </h1>
        <p className="text-muted">
          {forgot
            ? "If there’s an account for that email, we’ve sent a link to reset your password. Check your spam folder too."
            : "You can sign in with your new password."}
        </p>
        <Link className="hb-button" href="/auth/sign-in">
          Back to sign in
        </Link>
      </div>
    );

  return (
    <>
      <h1 className="hb-title mb-6">{headings[mode]}</h1>
      {forgot && (
        <p className="mb-5 text-muted">
          Enter the email you use for HeartBox and we’ll send you a reset link.
        </p>
      )}
      <form className="space-y-5" onSubmit={submit}>
        {signUp && (
          <div className="grid grid-cols-2 gap-3">
            <label className="hb-label">
              First name
              <input
                className="hb-input"
                name="firstName"
                autoComplete="given-name"
                maxLength={20}
                required
              />
            </label>
            <label className="hb-label">
              Last name
              <input
                className="hb-input"
                name="lastName"
                autoComplete="family-name"
                maxLength={20}
                required
              />
            </label>
          </div>
        )}
        {signUp && (
          <label className="hb-label">
            HeartBox invite code
            <input
              className="hb-input font-mono uppercase tracking-widest"
              name="inviteCode"
              autoComplete="off"
              autoCapitalize="characters"
              maxLength={50}
              placeholder="ABCDEFGH"
              required
            />
            <span className="mt-1.5 block text-xs text-muted">
              Ask the person who invited you for their HeartBox code.
            </span>
          </label>
        )}
        {!reset && (
          <label className="hb-label">
            Email
            <input
              className="hb-input"
              name="email"
              type="email"
              placeholder="you@example.com"
              maxLength={254}
              autoComplete="email"
              required
            />
          </label>
        )}
        {!forgot && (
          <div>
            <div className="flex items-center justify-between">
              <label className="hb-label" htmlFor="password">
                {reset ? "New password" : "Password"}
              </label>
              {signIn && (
                <Link
                  className="text-sm font-semibold text-brand hover:underline"
                  href="/auth/forgot-password"
                >
                  Forgot password?
                </Link>
              )}
            </div>
            <div className="relative mt-2">
              <input
                id="password"
                className="hb-input pr-12"
                type={visible ? "text" : "password"}
                name="password"
                minLength={signIn ? undefined : 8}
                required
                autoComplete={signIn ? "current-password" : "new-password"}
              />
              <button
                type="button"
                aria-label={visible ? "Hide password" : "Show password"}
                className="hb-icon absolute right-1.5 top-1/2 -translate-y-1/2 text-muted"
                onClick={() => setVisible(!visible)}
              >
                {visible ? <FiEyeOff /> : <FiEye />}
              </button>
            </div>
            {!signIn && (
              <p className="mt-1.5 text-xs text-muted">
                Use at least 8 characters, including a letter.
              </p>
            )}
          </div>
        )}
        {reset && (
          <label className="hb-label">
            Confirm password
            <input
              className="hb-input"
              type="password"
              name="confirm"
              minLength={8}
              required
              autoComplete="new-password"
            />
          </label>
        )}
        {error && (
          <p role="alert" className="text-sm font-semibold text-berry">
            {error}
          </p>
        )}
        <button className="hb-button w-full py-3.5 text-base" disabled={busy}>
          {busy ? "Please wait…" : actions[mode]}
        </button>
      </form>
      {(signIn || signUp) &&
        providers.map(
          (p) =>
            names[p] && (
              <a
                key={p}
                className="hb-secondary mt-3 w-full"
                href={API_BASE + "/accounts/" + p + "/login/"}
              >
                Continue with {names[p]}
              </a>
            ),
        )}
      <div className="mt-6 text-center text-sm text-muted">
        {signUp
          ? "Already have an account? "
          : signIn
            ? "New to HeartBox? "
            : ""}
        <Link
          className="font-bold text-brand hover:underline"
          href={signIn ? "/auth/sign-up" : "/auth/sign-in"}
        >
          {signIn ? "Sign up" : signUp ? "Sign in" : "Back to sign in"}
        </Link>
        {reset && (
          <Link
            href="/auth/forgot-password"
            className="mt-3 block font-bold text-brand hover:underline"
          >
            Request another link
          </Link>
        )}
      </div>
    </>
  );
}
