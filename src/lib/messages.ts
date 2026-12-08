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
  amountTooLarge: "Valor alto demais.",
  amountTooPrecise: "Use no máximo duas casas decimais.",
  dateInvalid: "Data inválida. Use dd/mm/aaaa.",
  categoryNameRequired: "Informe um nome para a categoria.",
  categoryColorRequired: "Escolha uma cor.",
  categoryIconRequired: "Escolha um ícone.",
  categoryNameInUse: "Já existe uma categoria ativa com esse nome.",
  categoryRestoreNameClash:
    "Já existe uma categoria ativa com esse nome. Renomeie-a antes de restaurar esta.",
  categoryProtected:
    "A categoria do cartão de crédito não pode ser arquivada nem mudar de tipo.",
  calendarDateInvalid: "Data inválida.",
  futureDate: "A data não pode ser depois de hoje.",
  amountZero: "Informe um valor maior que zero.",
  categoryRequired: "Escolha uma categoria.",
  earnerRequired: "Escolha quem recebeu.",
  descriptionTooLong: "Use no máximo 200 caracteres.",
  periodTooFar: "Escolha o período da data ou um dos vizinhos.",
  periodBeforeOpeningBalance:
    "Esse período é anterior ao saldo inicial, que já inclui essa movimentação.",
  transactionGone: "Essa transação não existe mais. Outra pessoa pode tê-la excluído.",
  categoryArchived: "Essa categoria está arquivada. Escolha outra.",
  beforeOpeningBalance:
    "Essa data é anterior ao saldo inicial, que já inclui essa movimentação.",
  openingBalanceMissing: "Informe o saldo inicial antes de lançar transações.",
  openingBalanceAfterTransactions:
    "Já há transações antes dessa data. O saldo inicial precisa ser de antes delas.",
  openingBalanceAfterAdjustments:
    "Já há ajustes de saldo de reserva antes dessa data. O saldo inicial precisa ser de antes deles.",
  reserveNeedsOpeningBalance: "Informe o saldo inicial antes de criar reservas.",
  adjustmentNeedsOpeningBalance: "Informe o saldo inicial antes de ajustar o saldo de uma reserva.",
  reserveNameRequired: "Informe um nome para a reserva.",
  reserveNameInUse: "Já existe uma reserva ativa com esse nome.",
  reserveRestoreNameClash:
    "Já existe uma reserva ativa com esse nome. Renomeie-a antes de restaurar esta.",
  reserveRequired: "Escolha uma reserva.",
  reserveArchived:
    "Essa reserva está arquivada, e o saldo dela não muda mais. Restaure-a antes, ou escolha outra.",
  reserveNegativeBalance: "A reserva ficaria com saldo negativo.",
  reserveNotEmpty: "Só dá para arquivar uma reserva com saldo zero. Resgate o que sobrou antes.",
  reserveGone: "Essa reserva não existe mais.",
  adjustmentUnchanged: "O saldo informado é igual ao atual. Não há o que ajustar.",
  adjustmentGone: "Esse ajuste não existe mais. Outra pessoa pode tê-lo excluído.",
  offline: "Sem conexão. Não foi possível salvar; tente de novo quando a internet voltar.",
  unexpected: "Algo deu errado. Tente novamente.",
} as const;
