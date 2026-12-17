import { SignUp } from "@clerk/nextjs";
import { clerkConfigured } from "../../../server/config";

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ continue?: string }>;
}) {
  const { continue: from } = await searchParams;
  const destination = from === "invite" || from === "teams" ? from : "reviewer";
  return (
    <main className="shell reading stack" id="main" tabIndex={-1}>
      <h1>Create an account</h1>
      {clerkConfigured() ? (
        <SignUp
          path="/sign-up"
          routing="path"
          forceRedirectUrl={"/" + destination}
          signInUrl={`/sign-in?continue=${destination}`}
        />
      ) : (
        <p role="alert">Account creation is unavailable in this environment.</p>
      )}
    </main>
  );
}
