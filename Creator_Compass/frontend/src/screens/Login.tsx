import { ArrowRight, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button, ErrorBanner } from "../components/ui";
import { useMutation } from "../hooks/useMutation";

export function Login({ onLogin }: { onLogin: (username: string, password: string) => Promise<void> }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const mutation = useMutation(async () => onLogin(username, password));

  async function submit(event: FormEvent) {
    event.preventDefault();
    try { await mutation.mutate(); } catch {}
  }

  return <div className="login-page">
    <section className="login-card">
      <span className="brand__mark"><Sparkles size={20} /></span>
      <span className="eyebrow">Creator Compass</span>
      <h1>Welcome back.</h1>
      <p>Sign in to continue your personalized creator journey.</p>
      <form onSubmit={submit}>
        <ErrorBanner message={mutation.error} onClose={mutation.clearError} />
        <label className="field"><span>Username</span><input autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} /></label>
        <label className="field"><span>Password</span><input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        <Button loading={mutation.loading}>Sign in <ArrowRight size={17} /></Button>
      </form>
    </section>
  </div>;
}
