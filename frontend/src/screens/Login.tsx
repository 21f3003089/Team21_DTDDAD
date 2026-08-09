import { ArrowRight, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button, ErrorBanner } from "../components/ui";
import { useMutation } from "../hooks/useMutation";

export function Login({ onLogin, onRegister }: { onLogin: (username: string, password: string) => Promise<void>; onRegister: (username: string, password: string) => Promise<void> }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [registering, setRegistering] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState("");
  const mutation = useMutation(async () => {
    if (registering) {
      if (password !== confirmPassword) throw new Error("Passwords do not match");
      return onRegister(username, password);
    }
    return onLogin(username, password);
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    try { await mutation.mutate(); } catch {}
  }

  return <div className="login-page">
    <section className="login-card">
      <span className="brand__mark"><Sparkles size={20} /></span>
      <span className="eyebrow">Creator Compass</span>
      <h1>{registering ? "Create your account." : "Welcome back."}</h1>
      <p>{registering ? "Set up a private creator workspace." : "Sign in to continue your personalized creator journey."}</p>
      <form onSubmit={submit}>
        <ErrorBanner message={mutation.error} onClose={mutation.clearError} />
        <label className="field"><span>Username</span><input autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} /></label>
        <label className="field"><span>Password</span><input type="password" autoComplete={registering ? "new-password" : "current-password"} minLength={registering ? 8 : undefined} required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        {registering && <label className="field"><span>Confirm password</span><input type="password" autoComplete="new-password" required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label>}
        <Button loading={mutation.loading}>{registering ? "Create account" : "Sign in"} <ArrowRight size={17} /></Button>
        <Button type="button" variant="ghost" onClick={() => { setRegistering((value) => !value); setConfirmPassword(""); mutation.clearError(); }}>
          {registering ? "Already have an account? Sign in" : "New here? Create an account"}
        </Button>
      </form>
    </section>
  </div>;
}
