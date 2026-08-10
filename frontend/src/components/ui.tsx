import { LoaderCircle, X } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { CreatorBot } from "./CreatorBot";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode; variant?: "primary" | "secondary" | "dark" | "light" | "ghost" | "danger";
  loading?: boolean; className?: string;
}
export function Button({ children, variant = "primary", loading = false, className = "", ...props }: ButtonProps) {
  return (
    <button className={`button button--${variant} ${className}`} disabled={loading || props.disabled} {...props}>
      {loading && <LoaderCircle size={17} className="spin" />}
      {children}
    </button>
  );
}

export function Card({ children, className = "" }: {children: ReactNode; className?: string}) {
  return <section className={`card ${className}`}>{children}</section>;
}

export function PageHeader({ eyebrow, title, description, action }: {eyebrow?: string; title: string; description?: string; action?: ReactNode}) {
  return (
    <header className="page-header">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </header>
  );
}

export function ErrorBanner({ message, onClose }: {message?: string; onClose?: () => void}) {
  if (!message) return null;
  return (
    <div className="error-banner" role="alert">
      <span>{message}</span>
      {onClose && <button onClick={onClose} aria-label="Dismiss"><X size={16} /></button>}
    </div>
  );
}

export function LoadingScreen() {
  return <div className="loading-screen"><div className="loading-bot"><CreatorBot mood="planning" /></div><span className="loading-kicker">Creator Compass</span><p>Opening your workspace<span className="loading-dots" aria-hidden="true"><i /><i /><i /></span></p><div className="loading-track" aria-hidden="true"><i /></div></div>;
}
