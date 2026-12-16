import { privateHeaders } from "../../../server/http";

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ status: "ok" }, { headers: privateHeaders });
}
