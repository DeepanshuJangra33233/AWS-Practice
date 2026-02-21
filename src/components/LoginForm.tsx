"use client";
// src/components/LoginForm.tsx

import { useState, FormEvent, ChangeEvent } from "react";
import { useRouter } from "next/navigation";

// ── Types ─────────────────────────────────────────────────────────────────────
type Step = "login" | "set_password";

interface FormState {
  email: string;
  password: string;
  newPassword: string;
  confirmPassword: string;
}

interface FieldErrors {
  email?: string;
  password?: string;
  newPassword?: string;
  confirmPassword?: string;
}

// Holds the Cognito challenge data between steps (never in localStorage)
interface ChallengeState {
  cognitoSession: string;
  username: string;
}

// ── Component ─────────────────────────────────────────────────────────────────
export function LoginForm() {
  const router = useRouter();

  const [step, setStep] = useState<Step>("login");
  const [challenge, setChallenge] = useState<ChallengeState | null>(null);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const [form, setForm] = useState<FormState>({
    email: "",
    password: "",
    newPassword: "",
    confirmPassword: "",
  });

  function setField(e: ChangeEvent<HTMLInputElement>) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    // Clear field error on change
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  function clearErrors() {
    setServerError("");
    setFieldErrors({});
  }

  // ── Step 1: Login ──────────────────────────────────────────────────────────
  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    clearErrors();

    // Client-side validation
    const errors: FieldErrors = {};
    if (!form.email.trim()) errors.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      errors.email = "Enter a valid email";
    if (!form.password) errors.password = "Password is required";
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.email.trim(),
          password: form.password,
        }),
      });

      const data = await res.json();

      if (!data.success) {
        setServerError(
          data.error ?? "Sign in failed. Please check your credentials.",
        );
        return;
      }

      // First-login: user needs to set a permanent password
      if (data.challenge === "NEW_PASSWORD_REQUIRED") {
        setChallenge({
          cognitoSession: data.cognitoSession,
          username: data.username,
        });
        setStep("set_password");
        return;
      }

      // Successful login — redirect
      router.push("/dashboard");
      router.refresh();
    } catch {
      setServerError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  // ── Step 2: Set new password ───────────────────────────────────────────────
  async function handleSetPassword(e: FormEvent) {
    e.preventDefault();
    clearErrors();

    const errors: FieldErrors = {};
    if (!form.newPassword) {
      errors.newPassword = "New password is required";
    } else {
      if (form.newPassword.length < 8)
        errors.newPassword = "Minimum 8 characters";
      else if (!/[A-Z]/.test(form.newPassword))
        errors.newPassword = "Add an uppercase letter";
      else if (!/[a-z]/.test(form.newPassword))
        errors.newPassword = "Add a lowercase letter";
      else if (!/[0-9]/.test(form.newPassword))
        errors.newPassword = "Add a number";
      else if (!/[^A-Za-z0-9]/.test(form.newPassword))
        errors.newPassword = "Add a special character (!@#$%...)";
    }
    if (!form.confirmPassword)
      errors.confirmPassword = "Please confirm your password";
    else if (form.newPassword !== form.confirmPassword)
      errors.confirmPassword = "Passwords do not match";

    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }

    if (!challenge) {
      setServerError("Session expired. Please start from the login page.");
      setStep("login");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/set-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.email.trim(),
          temporaryPassword: form.password,
          newPassword: form.newPassword,
          confirmPassword: form.confirmPassword,
          // Pass Cognito session data — NOT AWS credentials
          cognitoSession: challenge.cognitoSession,
          username: challenge.username,
        }),
      });

      const data = await res.json();

      if (!data.success) {
        setServerError(
          data.error ?? "Failed to set password. Please try again.",
        );
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setServerError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <>
      {/* Step indicator */}
      <div className="steps">
        <div className={`step ${step === "login" ? "active" : "done"}`} />
        <div className={`step ${step === "set_password" ? "active" : ""}`} />
      </div>

      {step === "login" ? (
        <>
          <h1 className="auth-title">Sign in</h1>
          <p className="auth-subtitle">
            Enter your email and password to access your account.
          </p>

          {serverError && (
            <div className="alert alert-error">{serverError}</div>
          )}

          <form onSubmit={handleLogin} noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="email">
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                className={`form-input${fieldErrors.email ? " has-error" : ""}`}
                placeholder="you@company.com"
                value={form.email}
                onChange={setField}
                autoComplete="email"
                autoFocus
                disabled={loading}
              />
              {fieldErrors.email && (
                <p className="field-error">{fieldErrors.email}</p>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="password">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                className={`form-input${fieldErrors.password ? " has-error" : ""}`}
                placeholder="••••••••"
                value={form.password}
                onChange={setField}
                autoComplete="current-password"
                disabled={loading}
              />
              {fieldErrors.password && (
                <p className="field-error">{fieldErrors.password}</p>
              )}
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
            >
              {loading && <span className="spinner" />}
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </>
      ) : (
        <>
          <h1 className="auth-title">Set your password</h1>
          <p className="auth-subtitle">
            Welcome! This is your first login. Please create a permanent
            password to continue.
          </p>

          {serverError && (
            <div className="alert alert-error">{serverError}</div>
          )}

          <form onSubmit={handleSetPassword} noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="newPassword">
                New password
              </label>
              <input
                id="newPassword"
                name="newPassword"
                type="password"
                className={`form-input${fieldErrors.newPassword ? " has-error" : ""}`}
                placeholder="Min 8 chars · uppercase · number · symbol"
                value={form.newPassword}
                onChange={setField}
                autoComplete="new-password"
                autoFocus
                disabled={loading}
              />
              {fieldErrors.newPassword && (
                <p className="field-error">{fieldErrors.newPassword}</p>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="confirmPassword">
                Confirm password
              </label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                className={`form-input${fieldErrors.confirmPassword ? " has-error" : ""}`}
                placeholder="••••••••"
                value={form.confirmPassword}
                onChange={setField}
                autoComplete="new-password"
                disabled={loading}
              />
              {fieldErrors.confirmPassword && (
                <p className="field-error">{fieldErrors.confirmPassword}</p>
              )}
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
            >
              {loading && <span className="spinner" />}
              {loading ? "Setting password…" : "Set password & sign in"}
            </button>

            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setStep("login");
                clearErrors();
                setChallenge(null);
              }}
              disabled={loading}
            >
              ← Back to sign in
            </button>
          </form>
        </>
      )}
    </>
  );
}
