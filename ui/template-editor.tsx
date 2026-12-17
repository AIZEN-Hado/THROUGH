"use client";

import { useState } from "react";
import type { Artifact } from "../shared/contract";
import {
  templateDefinition,
  type TemplateDefinition,
} from "../shared/workspace";
import { interviewPresentation } from "../shared/interviews";

const promptPhases = [
  "theory",
  "triage",
  "consequence",
  "coding",
  "submitted",
] as const;
const evidencePhases = ["theory", "triage", "consequence", "coding"] as const;
const phaseTitle = {
  theory: "Initial response",
  triage: "Decision",
  consequence: "Revision",
  coding: "Final submission",
  submitted: "Confirmation",
};

function ArtifactFields({
  artifact,
  onChange,
}: {
  artifact: Artifact;
  onChange: (value: Artifact) => void;
}) {
  return (
    <>
      <label className="tight">
        Evidence title
        <input
          className="field"
          value={artifact.label}
          onChange={(event) =>
            onChange({ ...artifact, label: event.target.value })
          }
          maxLength={160}
          required
        />
      </label>
      <label className="tight">
        Evidence content
        <textarea
          className="field"
          value={artifact.content}
          onChange={(event) =>
            onChange({ ...artifact, content: event.target.value })
          }
          maxLength={3000}
          required
        />
      </label>
    </>
  );
}

const newArtifact = (): Artifact => ({
  id: crypto.randomUUID(),
  label: "",
  content: "",
});

export function TemplateEditor({
  initial,
  onPublish,
  onClose,
  busy,
}: {
  initial: TemplateDefinition;
  onPublish: (definition: TemplateDefinition) => void;
  onClose: () => void;
  busy: boolean;
}) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(false);
  const [previewChoice, setPreviewChoice] = useState(
    initial.branches[0]?.id ?? "",
  );
  const branch =
    draft.branches.find(({ id }) => id === previewChoice) ?? draft.branches[0];

  return (
    <form
      className="surface stack"
      onSubmit={(event) => {
        event.preventDefault();
        const parsed = templateDefinition.safeParse(draft);
        if (!parsed.success) {
          setError(
            parsed.error.issues[0]?.message ?? "Check the assessment fields.",
          );
          return;
        }
        setError("");
        onPublish(parsed.data);
      }}
    >
      <h2>Edit assessment</h2>
      <label className="tight">
        Assessment name
        <input
          className="field"
          required
          value={draft.name}
          maxLength={160}
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
        />
      </label>
      <p>
        Final submission format:{" "}
        {interviewPresentation[draft.base].format === "text"
          ? "Written response"
          : "JavaScript"}
      </p>
      {promptPhases.map((phase) => (
        <label className="tight" key={phase}>
          {phaseTitle[phase]} prompt
          <textarea
            className="field"
            value={draft.prompts[phase]}
            maxLength={3000}
            required
            onChange={(event) =>
              setDraft({
                ...draft,
                prompts: { ...draft.prompts, [phase]: event.target.value },
              })
            }
          />
        </label>
      ))}
      <h3>Released evidence</h3>
      {evidencePhases.map((phase) => {
        const artifacts = draft.releases[phase] ?? [];
        const setArtifacts = (items: Artifact[]) =>
          setDraft({
            ...draft,
            releases: { ...draft.releases, [phase]: items },
          });
        return (
          <fieldset className="artifact stack" key={phase}>
            <legend>{phaseTitle[phase]}</legend>
            {artifacts.map((artifact) => (
              <div className="tight" key={artifact.id}>
                <ArtifactFields
                  artifact={artifact}
                  onChange={(value) =>
                    setArtifacts(
                      artifacts.map((item) =>
                        item.id === value.id ? value : item,
                      ),
                    )
                  }
                />
                <button
                  className="button secondary"
                  type="button"
                  onClick={() =>
                    setArtifacts(
                      artifacts.filter((item) => item.id !== artifact.id),
                    )
                  }
                >
                  Remove evidence
                </button>
              </div>
            ))}
            {artifacts.length < 6 && (
              <button
                className="button secondary"
                type="button"
                onClick={() => setArtifacts([...artifacts, newArtifact()])}
              >
                Add evidence
              </button>
            )}
          </fieldset>
        );
      })}
      <h3>Decision choices and consequences</h3>
      {draft.branches.map((choice, index) => {
        function update(value: typeof choice) {
          setDraft({
            ...draft,
            branches: draft.branches.map((item) =>
              item.id === value.id ? value : item,
            ),
          });
        }
        return (
          <fieldset className="artifact stack" key={choice.id}>
            <legend>Choice {index + 1}</legend>
            <label className="tight">
              Choice label
              <input
                className="field"
                value={choice.label}
                maxLength={160}
                required
                onChange={(event) =>
                  update({ ...choice, label: event.target.value })
                }
              />
            </label>
            <ArtifactFields
              artifact={choice.report}
              onChange={(report) => update({ ...choice, report })}
            />
            {draft.branches.length > 2 && (
              <button
                className="button secondary"
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    branches: draft.branches.filter(
                      ({ id }) => id !== choice.id,
                    ),
                  })
                }
              >
                Remove choice
              </button>
            )}
          </fieldset>
        );
      })}
      {draft.branches.length < 4 && (
        <button
          className="button secondary"
          type="button"
          onClick={() =>
            setDraft({
              ...draft,
              branches: [
                ...draft.branches,
                { id: crypto.randomUUID(), label: "", report: newArtifact() },
              ],
            })
          }
        >
          Add choice
        </button>
      )}
      <h3>Review rubric</h3>
      {draft.rubric.map((criterion) => {
        function update(value: typeof criterion) {
          setDraft({
            ...draft,
            rubric: draft.rubric.map((item) =>
              item.id === value.id ? value : item,
            ),
          });
        }
        return (
          <fieldset className="artifact stack" key={criterion.id}>
            <legend>{criterion.label}</legend>
            <label className="tight">
              Criterion label
              <input
                className="field"
                value={criterion.label}
                required
                maxLength={160}
                onChange={(event) =>
                  update({ ...criterion, label: event.target.value })
                }
              />
            </label>
            {([0, 1, 2] as const).map((score) => (
              <label className="tight" key={score}>
                Observable work for rating {score}
                <textarea
                  className="field"
                  value={criterion.anchors[score]}
                  required
                  maxLength={3000}
                  onChange={(event) => {
                    const anchors: typeof criterion.anchors = [
                      ...criterion.anchors,
                    ];
                    anchors[score] = event.target.value;
                    update({ ...criterion, anchors });
                  }}
                />
              </label>
            ))}
          </fieldset>
        );
      })}
      <h3>Reviewer follow-up</h3>
      <label className="tight">
        Follow-up prompt
        <textarea
          className="field"
          value={draft.verificationPrompt}
          required
          maxLength={3000}
          onChange={(event) =>
            setDraft({ ...draft, verificationPrompt: event.target.value })
          }
        />
      </label>
      <ArtifactFields
        artifact={draft.reviewerExample}
        onChange={(reviewerExample) => setDraft({ ...draft, reviewerExample })}
      />
      <button
        className="button secondary"
        type="button"
        onClick={() => setPreview(!preview)}
        aria-expanded={preview}
      >
        {preview ? "Hide candidate preview" : "Preview candidate rounds"}
      </button>
      {preview && branch && (
        <section className="artifact stack" aria-label="Candidate preview">
          <h3>{draft.name}</h3>
          <label className="tight">
            Preview decision
            <select
              className="field"
              value={branch.id}
              onChange={(event) => setPreviewChoice(event.target.value)}
            >
              {draft.branches.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {promptPhases.map((phase) => (
            <div key={phase} className="tight">
              <h4>{phaseTitle[phase]}</h4>
              <p>{draft.prompts[phase]}</p>
              {phase !== "submitted" &&
                [
                  ...(phase === "consequence" ? [branch.report] : []),
                  ...(draft.releases[phase] ?? []),
                ].map(({ id, label, content }) => (
                  <details key={id}>
                    <summary>{label}</summary>
                    <p>{content}</p>
                  </details>
                ))}
            </div>
          ))}
        </section>
      )}
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      <button className="button" disabled={busy}>
        Publish version
      </button>
      <button
        className="button secondary"
        disabled={busy}
        type="button"
        onClick={onClose}
      >
        Close editor
      </button>
    </form>
  );
}
