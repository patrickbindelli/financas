import { Suspense } from "react";

import { SignInForm } from "./sign-in-form";

export default function SignInPage() {
  return (
    // The form reads `?next=` from the URL, which is request-time data.
    <Suspense>
      <SignInForm />
    </Suspense>
  );
}
