import { SignIn } from "@clerk/nextjs";
import { AuthPageHeader } from "../../../components/AuthPageHeader";
import { GlobalBar } from "../../../components/nexora/NexoraChrome";

export default function SignInPage() {
  return (
    <>
      <GlobalBar />
      <main id="main" className="nexora-app flex flex-1 flex-col items-center justify-center gap-6 p-8">
        <AuthPageHeader />
        <SignIn />
      </main>
    </>
  );
}
