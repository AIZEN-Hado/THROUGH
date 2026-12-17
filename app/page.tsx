import Link from "next/link";

export default function Home() {
  return (
    <main className="shell landing" id="main" tabIndex={-1}>
      <div className="stack">
        <p className="kicker">Work-sample interviews</p>
        <h1>Show how you work.</h1>
        <p className="note reading">
          Work through a role-specific scenario, explain your choices, and adapt
          when new information arrives.
        </p>
      </div>
      <div className="stack landing-side">
        <p>Have an invitation? Open the link from your reviewer to begin.</p>
        <Link className="button" href="/teams">
          Hiring teams
        </Link>
      </div>
    </main>
  );
}
