import { interviewPresentation } from "../shared/interviews";
import {
  templateDefinition,
  type TemplateDefinition,
} from "../shared/workspace";
import type { Id } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import type { InterviewTemplateId } from "../shared/contract";
import { checkoutTemplate } from "./scenario";
import { supportTemplate } from "./support";
import type { InterviewTemplate } from "./template";

const published: Record<InterviewTemplateId, InterviewTemplate> = {
  checkout: checkoutTemplate,
  support: supportTemplate,
};
const versions = new Map(
  Object.values(published).map((template) => [template.version, template]),
);

export function publishedTemplate(id: InterviewTemplateId) {
  return published[id];
}

// Workers deployed before versioned templates only understand checkout DTOs.
export function supportsInterview(
  { version, teamId }: { version: string; teamId?: Id<"teams"> },
  templateAware?: boolean,
) {
  return (
    templateAware === true || (!teamId && version === checkoutTemplate.version)
  );
}

export function templateByVersion(version: string) {
  return versions.get(version);
}

export function seedDefinition(id: InterviewTemplateId): TemplateDefinition {
  const template = publishedTemplate(id);
  const presentation = interviewPresentation[id];
  return {
    name: presentation.title,
    base: id,
    prompts: template.prompts,
    releases: template.releases,
    branches: presentation.choices.map(({ id, label }) => {
      const report = template.branchReports[id];
      if (!report) throw new Error("Missing report for authored choice " + id);
      return { id, label, report };
    }),
    rubric: template.rubric,
    verificationPrompt: template.verificationPrompt,
    reviewerExample: template.reviewerExample,
  };
}

export async function resolveTemplate(
  db: QueryCtx["db"],
  version: string,
  teamId?: Id<"teams">,
) {
  const seed = templateByVersion(version);
  if (seed) return seed;
  const id = db.normalizeId("template_versions", version);
  const stored = id && teamId ? await db.get("template_versions", id) : null;
  if (!stored || stored.teamId !== teamId) return;
  const definition = templateDefinition.parse(JSON.parse(stored.definition));
  return {
    id: definition.base,
    version,
    name: definition.name,
    choices: definition.branches.map(({ id, label }) => ({ id, label })),
    deliverableFormat: interviewPresentation[definition.base].format,
    prompts: definition.prompts,
    releases: definition.releases,
    branchReports: Object.fromEntries(
      definition.branches.map(({ id, report }) => [id, report]),
    ),
    rubric: definition.rubric,
    verificationPrompt: definition.verificationPrompt,
    reviewerExample: definition.reviewerExample,
  } satisfies InterviewTemplate;
}

export function templateTitle(template: InterviewTemplate) {
  return template.name ?? interviewPresentation[template.id].title;
}
