import { notFound } from "next/navigation";
import { sessionIdSchema } from "../../../shared/contract";
import { Candidate } from "../../../ui/candidate";

export default async function CandidatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = sessionIdSchema.safeParse((await params).id);
  if (!id.success) notFound();
  return <Candidate id={id.data} />;
}
