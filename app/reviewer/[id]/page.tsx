import { notFound } from "next/navigation";
import { sessionIdSchema } from "../../../shared/contract";
import { ReviewDetail } from "../../../ui/review-detail";

export default async function ReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = sessionIdSchema.safeParse((await params).id);
  if (!id.success) notFound();
  return <ReviewDetail id={id.data} />;
}
