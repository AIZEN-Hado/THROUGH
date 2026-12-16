import Link from "next/link";

export default function Home() {
  return (
    <main className="shell landing" id="main" tabIndex={-1}>
      <div className="stack">
        <p className="kicker">Backend engineering work sample</p>
        <h1>Work through an incident.</h1>
        <p className="note reading">
          Investigate a checkout timeout, commit a mitigation, and adapt when
          new evidence arrives.
        </p>
      </div>
      <div className="stack landing-side">
        <p>Have an invitation? Open the link from your reviewer to begin.</p>
        <Link className="button" href="/reviewer">
          Reviewer workspace
        </Link>
      </div>
    </main>
  );
}
