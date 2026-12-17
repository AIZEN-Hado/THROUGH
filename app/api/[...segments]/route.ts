import { api } from "../../../convex/_generated/api";
import {
  actionRequest,
  failure,
  inviteRequest,
  redemptionRequest,
  reviewRequest,
  success,
} from "../../../shared/contract";
import { appOrigin } from "../../../server/config";
import { respond } from "../../../server/http";
import { withClient, withWrite } from "../../../server/transport";

type Context = { params: Promise<{ segments: string[] }> };
const unavailable = () => respond(failure("NOT_FOUND"));

export async function GET(request: Request, context: Context) {
  const { segments } = await context.params;
  const [area, resource, id] = segments;
  if (area === "sessions" && resource && segments.length === 2) {
    return withClient(request, (client) =>
      client.query(api.sessions.get, { id: resource, templateAware: true }),
    );
  }
  if (
    area === "sessions" &&
    resource &&
    id === "audio" &&
    segments.length === 4
  ) {
    return withClient(request, (client) =>
      client
        .query(api.sessions.get, { id: resource, templateAware: true })
        .then((result) => (result.ok ? failure("NOT_FOUND") : result)),
    );
  }
  if (area === "reviewer" && resource === "sessions") {
    if (segments.length === 2)
      return withClient(request, (client) =>
        client.query(api.reviewer.list, { templateAware: true }),
      );
    if (id && segments.length === 3)
      return withClient(request, (client) =>
        client.query(api.reviewer.detail, { id, templateAware: true }),
      );
  }
  return unavailable();
}

export async function POST(request: Request, context: Context) {
  const { segments } = await context.params;
  const [area, resource, action] = segments;
  if (area === "invitations" && segments.length === 1) {
    const origin = appOrigin();
    if (!origin) return respond(failure("UNAVAILABLE"));
    return withWrite(
      request,
      inviteRequest,
      async (client, input) => {
        const result = await client.mutation(api.invitations.create, input);
        if (!result.ok) return result;
        const url = new URL("/invite", origin);
        url.hash = result.value.token;
        return success({
          inviteUrl: url.href,
          expiresAt: result.value.expiresAt,
        });
      },
      201,
    );
  }
  if (
    area === "invitations" &&
    resource === "redeem" &&
    segments.length === 2
  ) {
    return withWrite(request, redemptionRequest, (client, input) =>
      client.mutation(api.invitations.redeem, {
        ...input,
        templateAware: true,
      }),
    );
  }
  if (
    area === "sessions" &&
    resource &&
    action === "actions" &&
    segments.length === 3
  ) {
    return withWrite(request, actionRequest, (client, input) =>
      client.mutation(api.sessions.act, {
        id: resource,
        action: input,
        templateAware: true,
      }),
    );
  }
  return unavailable();
}

export async function PUT(request: Request, context: Context) {
  const { segments } = await context.params;
  const [area, resource, id, action] = segments;
  if (
    area === "reviewer" &&
    resource === "sessions" &&
    id &&
    action === "review" &&
    segments.length === 4
  ) {
    return withWrite(request, reviewRequest, (client, input) =>
      client.mutation(api.reviewer.save, {
        id,
        review: input,
        templateAware: true,
      }),
    );
  }
  return unavailable();
}
