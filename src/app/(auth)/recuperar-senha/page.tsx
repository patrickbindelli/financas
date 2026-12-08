import { Suspense } from "react";

import { RequestResetForm } from "./request-reset-form";

export default function RequestResetPage() {
  return (
    <Suspense>
      <RequestResetForm />
    </Suspense>
  );
}
