import Link from "next/link";
import type { ReactNode } from "react";
import type { Artifact, Phase } from "../shared/contract";

export const phaseNames: Record<Phase, string> = {
  theory: "Theory",
  triage: "Incident triage",
  consequence: "Consequence",
  coding: "Coding exercise",
  submitted: "Submitted",
};

export function Header({ account }: { account?: ReactNode }) {
  return (
    <header className="site-header">
      <a className="skip-link button" href="#main">
        Skip to content
      </a>
      <div className="header-inner">
        <Link className="brand" href="/">
          <span className="brand-mark" aria-hidden="true" />
          THROUGH
        </Link>
        {account}
      </div>
    </header>
  );
}

export function Evidence({ artifacts }: { artifacts: Artifact[] }) {
  return (
    <section className="surface tight" aria-label="Released evidence">
      <h2>Evidence</h2>
      {artifacts.map((artifact) => (
        <details className="artifact" key={artifact.id}>
          <summary>{artifact.label}</summary>
          <pre>{artifact.content}</pre>
        </details>
      ))}
    </section>
  );
}

export function SignInLink({
  source,
  session,
}: {
  source?: "invite" | "reviewer";
  session?: string;
}) {
  const query = new URLSearchParams(
    source ? { continue: source } : session ? { session } : {},
  );
  return (
    <Link
      className="button"
      href={query.size ? `/sign-in?${query}` : "/sign-in"}
    >
      Sign in
    </Link>
  );
}
