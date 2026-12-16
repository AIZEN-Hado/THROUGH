import { SignIn } from "@clerk/nextjs";
import { clerkConfigured } from "../../../server/config";
import { sessionIdSchema } from "../../../shared/contract";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ continue?: string; session?: string }>;
}) {
  const query = await searchParams;
  const session = sessionIdSchema.safeParse(query.session);
  const fromInvite = query.continue === "invite";
  const target = session.success
    ? `/session/${session.data}`
    : fromInvite
      ? "/invite"
      : "/reviewer";
  return (
    <main className="shell reading stack" id="main" tabIndex={-1}>
      <h1>Sign in</h1>
      {clerkConfigured() ? (
        <SignIn
          path="/sign-in"
          routing="path"
          forceRedirectUrl={target}
          signUpUrl={`/sign-up?continue=${fromInvite ? "invite" : "reviewer"}`}
        />
      ) : (
        <p role="alert">Sign-in is unavailable in this environment.</p>
      )}
    </main>
  );
}
