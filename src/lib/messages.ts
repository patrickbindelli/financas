/**
 * Shared pt-BR wording for messages shown in more than one place, so the same
 * situation always reads the same way.
 */
export const messages = {
  signInFailed: "E-mail ou senha incorretos",
  signInRateLimited: "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
  partnerLimitReached: "Já existem duas contas. Não é possível criar uma terceira.",
  noAccountWithEmail: (email: string) => `Nenhuma conta com o e-mail ${email}.`,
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
  planNeedsOpeningBalance: "Informe o saldo inicial antes de planejar.",
  planPeriodClosed: "Só dá para mudar o plano do período atual e do próximo.",
  planItemFixed: "Um item não muda de período nem de tipo. Exclua-o e crie outro.",
  planDateTooFar: "Escolha uma data no período do plano ou em um dos vizinhos.",
  planKindRequired: "Escolha se é uma receita, uma conta ou uma reserva.",
  planItemNameRequired: "Informe um nome.",
  planItemNameTooLong: "Use no máximo 60 caracteres.",
  planReserveTaken: "Este plano já tem um aporte para essa reserva.",
  planItemGone: "Esse item não existe mais. Outra pessoa pode tê-lo excluído.",
  planLinkMismatch: "Essa transação não pode cumprir este item.",
  planLinkTaken: "Essa transação ou esse item já foi vinculado. Atualize a página.",
  planItemGoneOnRecord:
    "Esse item do plano não existe mais. Salve de novo para lançar a transação sem vínculo.",
  planItemTakenOnRecord:
    "Esse item do plano já foi cumprido por outra transação. Salve de novo para lançar esta sem vínculo.",
  planLinkMismatchOnRecord:
    "Essa transação não pode cumprir o item do plano. Salve de novo para lançá-la sem vínculo.",
  planPeriodClosedOnRecord:
    "O plano desse período não pode mais mudar. Salve de novo para lançar a transação sem vínculo.",
  planAlreadyUnlinked: "Este item já não tem vínculo. Atualize a página.",
  planCopySource: "Só dá para copiar itens do período anterior.",
  planAlreadyCopied: "Algum desses itens já foi copiado. Atualize a lista.",
  planCopyNothingChosen: "Escolha ao menos um item.",
  budgetCategoryFixed: "Orçamentos são só para categorias variáveis. Escolha outra.",
  budgetCategoryCardBill:
    "O cartão de crédito entra no plano como conta, não como orçamento. Escolha outra categoria.",
  budgetCategoryTaken: "Esta categoria já tem orçamento neste mês.",
  budgetGone: "Esse orçamento não existe mais. Outra pessoa pode tê-lo excluído.",
  categoryBudgeted:
    "Esta categoria tem orçamento no mês atual ou no próximo. Exclua o orçamento antes.",
  concurrentChange: "Outra pessoa mudou isso ao mesmo tempo. Tente de novo.",
  offline: "Sem conexão. Não foi possível salvar; tente de novo quando a internet voltar.",
  unexpected: "Algo deu errado. Tente novamente.",
} as const;
