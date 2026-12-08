/**
 * Shared pt-BR wording for messages shown in more than one place, so the same
 * situation always reads the same way.
 */
export const messages = {
  signInFailed: "E-mail ou senha incorretos",
  signInRateLimited: "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
  passwordResetSent:
    "Se existir uma conta com esse e-mail, enviamos um link para redefinir a senha.",
  passwordTooShort: "A senha precisa ter pelo menos 8 caracteres.",
  passwordsDontMatch: "As senhas não conferem.",
  passwordResetLinkInvalid:
    "Este link de redefinição é inválido ou expirou. Peça um novo.",
  required: "Campo obrigatório.",
  amountInvalid: "Valor inválido.",
  amountTooPrecise: "Use no máximo duas casas decimais.",
  dateInvalid: "Data inválida. Use dd/mm/aaaa.",
  categoryNameRequired: "Informe um nome para a categoria.",
  categoryNameInUse: "Já existe uma categoria ativa com esse nome.",
  categoryRestoreNameClash:
    "Já existe uma categoria ativa com esse nome. Renomeie-a antes de restaurar esta.",
  categoryProtected:
    "A categoria do cartão de crédito não pode ser arquivada nem mudar de tipo.",
  unexpected: "Algo deu errado. Tente novamente.",
} as const;
