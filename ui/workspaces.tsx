"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { sessionIdSchema } from "../shared/contract";
import {
  invitationLink,
  templateDefinition,
  workspaceList,
  workspaceView,
  type TemplateDefinition,
} from "../shared/workspace";
import { SignInLink } from "./chrome";
import { message, request, RequestError } from "./client";
import { TemplateEditor } from "./template-editor";

const identified = z.object({ id: sessionIdSchema });
const invitationStatus = z.union([
  invitationLink,
  z.object({ revoked: z.literal(true) }),
]);
const definitionResponse = z.object({ definition: z.string() });

export function TeamList() {
  const [data, setData] = useState<z.infer<typeof workspaceList>>();
  const [error, setError] = useState("");
  const [signIn, setSignIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const load = useCallback(async () => {
    try {
      setData(await request("/api/teams", workspaceList));
      setError("");
    } catch (cause) {
      setError(message(cause));
      setSignIn(
        cause instanceof RequestError && cause.code === "UNAUTHENTICATED",
      );
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function write(path: string, body: unknown) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { id } = await request(path, identified, { method: "POST", body });
      window.location.assign("/teams/" + id);
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main id="main" className="shell reading stack" tabIndex={-1}>
      <h1>Hiring teams</h1>
      <Link href="/reviewer">Existing interview reviews</Link>
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      {signIn && <SignInLink source="teams" />}
      {!data && !error && <p role="status">Loading teams…</p>}
      {data && (
        <>
          {data.teams.length > 0 && (
            <ul className="timeline">
              {data.teams.map((team) => (
                <li key={team.id}>
                  <Link href={"/teams/" + team.id}>{team.name}</Link> ·{" "}
                  {team.role}
                </li>
              ))}
            </ul>
          )}
          {data.pending.map((team) => (
            <button
              type="button"
              className="button secondary"
              disabled={busy}
              key={team.id}
              onClick={() =>
                void write("/api/teams/" + team.id + "/accept", {})
              }
            >
              Join {team.name}
            </button>
          ))}
          {!data.canCreate &&
            data.teams.length === 0 &&
            data.pending.length === 0 && (
              <p>No teams or reviewer invitations yet.</p>
            )}
          {data.canCreate && (
            <form
              className="surface stack"
              onSubmit={(event) => {
                event.preventDefault();
                void write("/api/teams", { name });
              }}
            >
              <label className="tight">
                Team name
                <input
                  className="field"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  maxLength={160}
                />
              </label>
              <button className="button" disabled={busy}>
                Create team
              </button>
            </form>
          )}
        </>
      )}
    </main>
  );
}

export function Workspace({ id }: { id: string }) {
  const url = "/api/teams/" + encodeURIComponent(id);
  const [data, setData] = useState<z.infer<typeof workspaceView>>();
  const [draft, setDraft] = useState<{
    definition: TemplateDefinition;
    previousVersion?: string;
  }>();
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [signIn, setSignIn] = useState(false);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      setData(await request(url, workspaceView));
    } catch (cause) {
      setError(message(cause));
      setSignIn(
        cause instanceof RequestError && cause.code === "UNAUTHENTICATED",
      );
    }
  }, [url]);
  useEffect(() => {
    void load();
  }, [load]);

  async function run(operation: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      await operation();
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  }
  const post = <T,>(path: string, schema: z.ZodType<T>, body: unknown) =>
    request(url + path, schema, { method: "POST", body });

  function openTemplate(version: string, edit: boolean) {
    void run(async () => {
      const { definition } = await request(
        url + "/templates/" + version,
        definitionResponse,
      );
      setDraft({
        definition: templateDefinition.parse(JSON.parse(definition)),
        previousVersion: edit ? version : undefined,
      });
    });
  }

  function issue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    void run(async () => {
      setLink("");
      const result = await post("/invitations", invitationLink, {
        email: fields.get("email"),
        version: fields.get("version"),
        reviewer: fields.get("reviewer") || undefined,
      });
      setLink(result.inviteUrl);
      setStatus(
        "Invitation issued. Share the link with the invited candidate.",
      );
      await load();
    });
  }

  function updateInvitation(invitation: string, action: "revoke" | "replace") {
    void run(async () => {
      setLink("");
      const result = await post(
        "/invitations/" + invitation,
        invitationStatus,
        { action },
      );
      if ("inviteUrl" in result) setLink(result.inviteUrl);
      setStatus(
        action === "revoke"
          ? "Invitation revoked."
          : "New invitation link issued.",
      );
      await load();
    });
  }

  function member(email: string, enabled: boolean) {
    void run(async () => {
      await post("/members", identified, { email, enabled });
      setStatus(
        enabled
          ? "Reviewer access enabled. They can join from Hiring teams."
          : "Reviewer access revoked.",
      );
      await load();
    });
  }

  return (
    <main id="main" className="shell stack" tabIndex={-1}>
      <Link href="/teams">Hiring teams</Link>
      <h1>{data?.name ?? "Hiring team"}</h1>
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      {status && <p role="status">{status}</p>}
      {signIn && <SignInLink source="teams" />}
      {!data && !error && <p role="status">Loading team…</p>}
      {data && (
        <>
          <div className="workspace">
            <section className="surface stack">
              <h2>Published assessments</h2>
              {data.templates.length > 0 && (
                <ul className="timeline">
                  {data.templates.map((template) => (
                    <li key={template.version} className="tight">
                      <strong>{template.name}</strong>
                      <time
                        dateTime={new Date(template.createdAt).toISOString()}
                      >
                        {new Date(template.createdAt).toLocaleDateString()}
                      </time>
                      {data.role === "owner" && (
                        <button
                          className="button secondary"
                          type="button"
                          disabled={busy}
                          onClick={() => openTemplate(template.version, true)}
                        >
                          Create next version of {template.name}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {data.role === "owner" && (
                <>
                  <button
                    className="button secondary"
                    type="button"
                    disabled={busy}
                    onClick={() => openTemplate("checkout", false)}
                  >
                    Start from checkout
                  </button>
                  <button
                    className="button secondary"
                    type="button"
                    disabled={busy}
                    onClick={() => openTemplate("support", false)}
                  >
                    Start from customer support
                  </button>
                </>
              )}
            </section>
            <section className="surface stack">
              <h2>Invite a candidate</h2>
              {data.templates.length === 0 ? (
                <p>Publish an assessment to issue an invitation.</p>
              ) : (
                <form className="stack" onSubmit={issue}>
                  <label className="tight">
                    Candidate email
                    <input
                      className="field"
                      name="email"
                      type="email"
                      required
                      maxLength={254}
                    />
                  </label>
                  <label className="tight">
                    Assessment
                    <select className="field" name="version">
                      {data.templates.map((template) => (
                        <option key={template.version} value={template.version}>
                          {template.name} ·{" "}
                          {new Date(template.createdAt)
                            .toISOString()
                            .slice(0, 10)}{" "}
                          · {template.version.slice(-6)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {data.role === "owner" && (
                    <label className="tight">
                      Assigned reviewer
                      <select className="field" name="reviewer">
                        <option value="">Me</option>
                        {data.members.map(({ email, id }) =>
                          id ? (
                            <option key={id} value={id}>
                              {email}
                            </option>
                          ) : null,
                        )}
                      </select>
                    </label>
                  )}
                  <button className="button" disabled={busy}>
                    Create invitation
                  </button>
                </form>
              )}
              {link && (
                <label className="tight">
                  Invitation link
                  <input
                    className="field"
                    value={link}
                    readOnly
                    onFocus={(event) => event.target.select()}
                  />
                </label>
              )}
            </section>
          </div>
          {draft && (
            <TemplateEditor
              key={draft.previousVersion ?? draft.definition.base}
              initial={draft.definition}
              busy={busy}
              onClose={() => setDraft(undefined)}
              onPublish={(definition) => {
                void run(async () => {
                  await post("/templates", identified, {
                    template: definition,
                    previousVersion: draft.previousVersion,
                  });
                  setDraft(undefined);
                  setStatus("Assessment version published.");
                  await load();
                });
              }}
            />
          )}
          <section className="surface stack">
            <h2>Invitations and submissions</h2>
            {data.invitations.length === 0 && <p>No invitations issued.</p>}
            <ul className="timeline">
              {data.invitations.map((invite) => (
                <li className="tight" key={invite.id}>
                  <strong>{invite.email}</strong>
                  <span>
                    {invite.name} · {invite.status}
                  </span>
                  {invite.sessionId ? (
                    invite.submitted ? (
                      <Link href={"/reviewer/" + invite.sessionId}>
                        Open review for {invite.email}
                      </Link>
                    ) : (
                      <span>Interview in progress</span>
                    )
                  ) : (
                    <>
                      <button
                        className="button secondary"
                        disabled={busy}
                        type="button"
                        onClick={() => updateInvitation(invite.id, "replace")}
                      >
                        Replace link for {invite.email}
                      </button>
                      {invite.status !== "revoked" && (
                        <button
                          className="button secondary"
                          disabled={busy}
                          type="button"
                          onClick={() => updateInvitation(invite.id, "revoke")}
                        >
                          Revoke invitation for {invite.email}
                        </button>
                      )}
                    </>
                  )}
                </li>
              ))}
            </ul>
            <button
              className="button secondary"
              type="button"
              onClick={() => void run(load)}
              disabled={busy}
            >
              Refresh invitations
            </button>
          </section>
          {data.role === "owner" && (
            <section className="surface stack">
              <h2>Team reviewers</h2>
              <form
                className="stack"
                onSubmit={(event) => {
                  event.preventDefault();
                  const email = new FormData(event.currentTarget).get("email");
                  if (typeof email === "string") member(email, true);
                }}
              >
                <label className="tight">
                  Reviewer email
                  <input
                    className="field"
                    name="email"
                    type="email"
                    required
                    maxLength={254}
                  />
                </label>
                <button className="button" disabled={busy}>
                  Invite reviewer
                </button>
              </form>
              <ul className="timeline">
                {data.members.map(({ email, status }) => (
                  <li className="tight" key={email}>
                    <span>
                      {email} · {status}
                    </span>
                    <button
                      className="button secondary"
                      disabled={busy}
                      type="button"
                      onClick={() => member(email, status === "revoked")}
                    >
                      {status === "revoked" ? "Restore" : "Revoke"} access for{" "}
                      {email}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </main>
  );
}
