"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        const diagnostic = result?.diagnostic
          ? "\nDiagnostic: " + JSON.stringify(result.diagnostic)
          : "";
        setError((result?.error || "Invalid username or password.") + diagnostic);
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("Unable to sign in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-screen">
      <form className="login-card" onSubmit={submit}>
        <div className="login-mark">FR</div>
        <p className="login-eyebrow">FALCON REVIVE</p>
        <h1>ERP Portal</h1>
        <p className="login-subtitle">Secure sign in</p>
        <label className="login-field">Username
          <input autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} required />
        </label>
        <label className="login-field">Password
          <input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required />
        </label>
        {error && <p className="login-error" role="alert" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 12 }}>{error}</p>}
        <button className="login-submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        <p className="login-footnote">Authorized Falcon Revive users only</p>
      </form>
    </main>
  );
}
