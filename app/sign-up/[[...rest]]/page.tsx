import { SignUp } from "@clerk/nextjs";
import { clerkConfigured } from "../../../server/config";

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ continue?: string }>;
}) {
  const fromInvite = (await searchParams).continue === "invite";
  return (
    <main className="shell reading stack" id="main" tabIndex={-1}>
      <h1>Create an account</h1>
      {clerkConfigured() ? (
        <SignUp
          path="/sign-up"
          routing="path"
          forceRedirectUrl={fromInvite ? "/invite" : "/reviewer"}
          signInUrl={`/sign-in?continue=${fromInvite ? "invite" : "reviewer"}`}
        />
      ) : (
        <p role="alert">Account creation is unavailable in this environment.</p>
      )}
    </main>
  );
}
