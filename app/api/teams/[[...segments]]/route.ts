import { z } from "zod";
import { api } from "../../../../convex/_generated/api";
import { failure, success } from "../../../../shared/contract";
import {
  invitationUpdate,
  memberRequest,
  publishRequest,
  workspaceInviteRequest,
  workspaceRequest,
} from "../../../../shared/workspace";
import { appOrigin } from "../../../../server/config";
import { respond } from "../../../../server/http";
import { withClient, withWrite } from "../../../../server/transport";

type Context = { params: Promise<{ segments?: string[] }> };
const unavailable = () => respond(failure("NOT_FOUND"));
const empty = z.strictObject({});

function inviteResponse(
  origin: string,
  { token, expiresAt }: { token: string; expiresAt: number },
) {
  const url = new URL("/invite", origin);
  url.hash = token;
  return success({ inviteUrl: url.href, expiresAt });
}

export async function GET(request: Request, context: Context) {
  const { segments = [] } = await context.params;
  const [id, resource, version] = segments;
  if (segments.length === 0)
    return withClient(request, (client) => client.query(api.teams.list, {}));
  if (!id) return unavailable();
  if (segments.length === 1)
    return withClient(request, (client) =>
      client.query(api.teams.detail, { id }),
    );
  if (segments.length === 3 && resource === "templates" && version)
    return withClient(request, (client) =>
      client.query(api.teams.template, { id, version }),
    );
  return unavailable();
}

export async function POST(request: Request, context: Context) {
  const { segments = [] } = await context.params;
  const [id, resource, invitation] = segments;
  if (segments.length === 0)
    return withWrite(
      request,
      workspaceRequest,
      (client, input) => client.mutation(api.teams.create, input),
      201,
    );

  if (!id) return unavailable();

  if (segments.length === 2 && resource === "accept")
    return withWrite(request, empty, (client) =>
      client.mutation(api.teams.accept, { id }),
    );

  if (segments.length === 2 && resource === "members")
    return withWrite(request, memberRequest, (client, input) =>
      client.mutation(api.teams.member, { id, ...input }),
    );

  if (segments.length === 2 && resource === "templates")
    return withWrite(
      request,
      publishRequest,
      (client, input) =>
        client.mutation(api.teams.publish, {
          id,
          definition: JSON.stringify(input.template),
          previousVersion: input.previousVersion,
        }),
      201,
    );

  if (resource === "invitations") {
    const origin = appOrigin();
    if (!origin) return respond(failure("UNAVAILABLE"));
    if (segments.length === 2)
      return withWrite(
        request,
        workspaceInviteRequest,
        async (client, input) => {
          const result = await client.mutation(api.invitations.issueForTeam, {
            id,
            ...input,
          });
          return result.ok ? inviteResponse(origin, result.value) : result;
        },
        201,
      );
    if (segments.length === 3 && invitation)
      return withWrite<
        z.infer<typeof invitationUpdate>,
        { inviteUrl: string; expiresAt: number } | { revoked: true }
      >(request, invitationUpdate, async (client, { action }) => {
        const result = await client.mutation(api.invitations.updateForTeam, {
          id,
          invitation,
          action,
        });
        if (!result.ok) return result;
        return "token" in result.value
          ? inviteResponse(origin, {
              token: result.value.token,
              expiresAt: result.value.expiresAt,
            })
          : success({ ...result.value });
      });
  }

  return unavailable();
}
