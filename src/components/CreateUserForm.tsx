"use client";
// src/components/CreateUserForm.tsx

import { useState, FormEvent, ChangeEvent } from "react";
import type { UserRole } from "@/../types/index";

interface FormState {
  name: string;
  email: string;
  phone: string;
  role: UserRole;
}

interface FieldErrors {
  name?: string;
  email?: string;
  phone?: string;
  role?: string;
}

const ROLES: { value: UserRole; label: string; description: string }[] = [
  {
    value: "admin",
    label: "Admin",
    description: "Manage users and view all data",
  },
  {
    value: "account",
    label: "Account",
    description: "Manage own account and data",
  },
  { value: "user", label: "User", description: "Basic access — view own data" },
];

export function CreateUserForm() {
  const [form, setForm] = useState<FormState>({
    name: "",
    email: "",
    phone: "",
    role: "user",
  });

  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  function setField(e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  function validate(): FieldErrors {
    const errors: FieldErrors = {};

    if (!form.name.trim() || form.name.trim().length < 2)
      errors.name = "Name must be at least 2 characters";
    else if (!/^[a-zA-Z\s'-]+$/.test(form.name))
      errors.name = "Name contains invalid characters";

    if (!form.email.trim()) errors.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      errors.email = "Enter a valid email address";

    if (!form.phone.trim()) errors.phone = "Phone is required";
    else if (!/^\+[1-9]\d{7,14}$/.test(form.phone))
      errors.phone = "Use E.164 format e.g. +14155552671";

    if (!form.role) errors.role = "Please select a role";

    return errors;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setServerError("");
    setSuccessMessage("");

    const errors = validate();
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/admin/create-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = await res.json();

      if (!data.success) {
        setServerError(
          data.error ?? "Failed to create user. Please try again.",
        );
        return;
      }

      setSuccessMessage(data.message);
      setForm({ name: "", email: "", phone: "", role: "user" });
    } catch {
      setServerError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {serverError && <div className="alert alert-error">{serverError}</div>}
      {successMessage && (
        <div className="alert alert-success">{successMessage}</div>
      )}

      <div className="form-row">
        {/* Name */}
        <div className="form-group">
          <label className="form-label" htmlFor="cu-name">
            Full name
          </label>
          <input
            id="cu-name"
            name="name"
            type="text"
            className={`form-input${fieldErrors.name ? " has-error" : ""}`}
            placeholder="Jane Doe"
            value={form.name}
            onChange={setField}
            disabled={loading}
          />
          {fieldErrors.name && (
            <p className="field-error">{fieldErrors.name}</p>
          )}
        </div>

        {/* Phone */}
        <div className="form-group">
          <label className="form-label" htmlFor="cu-phone">
            Phone (E.164)
          </label>
          <input
            id="cu-phone"
            name="phone"
            type="tel"
            className={`form-input${fieldErrors.phone ? " has-error" : ""}`}
            placeholder="+14155552671"
            value={form.phone}
            onChange={setField}
            disabled={loading}
          />
          {fieldErrors.phone && (
            <p className="field-error">{fieldErrors.phone}</p>
          )}
        </div>

        {/* Email */}
        <div className="form-group">
          <label className="form-label" htmlFor="cu-email">
            Email address
          </label>
          <input
            id="cu-email"
            name="email"
            type="email"
            className={`form-input${fieldErrors.email ? " has-error" : ""}`}
            placeholder="jane@company.com"
            value={form.email}
            onChange={setField}
            disabled={loading}
          />
          {fieldErrors.email && (
            <p className="field-error">{fieldErrors.email}</p>
          )}
        </div>

        {/* Role */}
        <div className="form-group">
          <label className="form-label" htmlFor="cu-role">
            Role
          </label>
          <select
            id="cu-role"
            name="role"
            className={`form-select${fieldErrors.role ? " has-error" : ""}`}
            value={form.role}
            onChange={setField}
            disabled={loading}
          >
            {ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label} — {r.description}
              </option>
            ))}
          </select>
          {fieldErrors.role && (
            <p className="field-error">{fieldErrors.role}</p>
          )}
        </div>
      </div>

      <button type="submit" className="btn-submit" disabled={loading}>
        {loading && <span className="spinner" />}
        {loading ? "Creating…" : "Invite user"}
      </button>
    </form>
  );
}
