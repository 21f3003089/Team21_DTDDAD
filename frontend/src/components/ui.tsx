import { LoaderCircle, X } from "lucide-react";
import { createPortal } from "react-dom";
import { useEffect } from "react";
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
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

export function Card({ children, className = "", ...props }: HTMLAttributes<HTMLElement> & { children: ReactNode }) {
  return <section className={`card ${className}`} {...props}>{children}</section>;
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

/* ------------------------------------------------------------ additions --- */

/**
 * A labelled progress bar.
 *
 * Takes the numbers rather than a percentage so the caller cannot round away
 * the difference between "2 of 3" and "67%" — the first is legible, the second
 * is not.
 */
export function Meter({ value, total, tone = "purple", label }: {
  value: number; total: number; tone?: "purple" | "mint" | "amber"; label?: string;
}) {
  const percent = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div className={`meter meter--${tone}`}>
      {label && <div className="meter__label"><span>{label}</span><strong>{value}/{total}</strong></div>}
      <div className="meter__track" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={total}>
        <i style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

/** A 0–100 score with a tone that follows the number, not the author's mood. */
export function ScorePill({ score, size = "md" }: { score: number; size?: "sm" | "md" | "lg" }) {
  const tone = score >= 75 ? "good" : score >= 55 ? "fair" : "poor";
  return <span className={`score-pill score-pill--${tone} score-pill--${size}`}>{score}<small>/100</small></span>;
}

/** An empty state that always offers the way out, never just an apology. */
export function EmptyState({ icon, title, body, action }: {
  icon?: ReactNode; title: string; body: string; action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      {icon && <span className="empty-state__icon">{icon}</span>}
      <h3>{title}</h3>
      <p>{body}</p>
      {action}
    </div>
  );
}

/** Section heading with an optional trailing control. */
export function SectionTitle({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="section-title">
      <div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>
      {action}
    </div>
  );
}

/**
 * Rendered through a portal to `document.body`, which is not optional.
 *
 * The page wrapper animates `transform` and carries a `view-transition-name`,
 * and either makes it the containing block for `position: fixed`. Inside it the
 * backdrop covered only the content column and the dialog sat wherever that
 * box happened to be, rather than centred on the screen.
 */
export function Modal({ title, onClose, children, wide = false }: {
  title: string; onClose: () => void; children: ReactNode; wide?: boolean;
}) {
  // Escape should always close a dialog; a mouse is not the only way out.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className={`modal ${wide ? "modal--wide" : ""}`} onClick={(event) => event.stopPropagation()}>
        <header className="modal__head">
          <h2>{title}</h2>
          <button onClick={onClose} aria-label="Close"><X size={17} /></button>
        </header>
        <div className="modal__body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** A short-lived confirmation, so an action never completes in silence. */
export function Toast({ message, tone = "good" }: { message: string; tone?: "good" | "info" }) {
  return <div className={`toast toast--${tone}`} role="status">{message}</div>;
}
