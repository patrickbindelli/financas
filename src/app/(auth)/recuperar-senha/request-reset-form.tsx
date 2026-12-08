"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { messages } from "@/lib/messages";

import { requestPasswordReset, type RequestResetState } from "./actions";

export function RequestResetForm() {
  const linkInvalid = useSearchParams().get("erro") === "link";
  const [state, action, pending] = useActionState<RequestResetState, FormData>(
    requestPasswordReset,
    {},
  );

  if (state.sent) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm">{messages.passwordResetSent}</p>
        <Link href="/entrar" className="text-sm underline-offset-4 hover:underline">
          Voltar para entrar
        </Link>
      </div>
    );
  }

  return (
    <form action={action}>
      <FieldGroup>
        {linkInvalid && <FieldError>{messages.passwordResetLinkInvalid}</FieldError>}
        <Field>
          <FieldLabel htmlFor="email">E-mail</FieldLabel>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
          />
          <FieldDescription>
            Enviaremos um link para você escolher uma nova senha.
          </FieldDescription>
        </Field>
        {state.error && <FieldError>{state.error}</FieldError>}
        <Button type="submit" disabled={pending}>
          Enviar link
        </Button>
        <Link
          href="/entrar"
          className="text-center text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          Voltar para entrar
        </Link>
      </FieldGroup>
    </form>
  );
}
