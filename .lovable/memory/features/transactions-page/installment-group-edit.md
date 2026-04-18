---
name: Installment Group Category Edit
description: Editing category of one installment can propagate to all linked installments via installment_group_id
type: feature
---
Ao editar uma transação que faz parte de um parcelamento (`installment_group_id != null` e `installment_total > 1`), o `TransactionDialog` detecta mudança de `category_id` e exibe um checkbox "Aplicar a todas as N parcelas desta compra" (marcado por default). Se marcado, no submit o caller (`Transactions.tsx`) chama `updateInstallmentGroup({ groupId, patch: { category_id } })` do hook `useTransactions`, que faz UPDATE em todas as linhas com aquele `installment_group_id`. Arquitetura genérica: `applyToInstallmentGroup.patch` aceita qualquer campo, mas a UI só expõe categoria por enquanto.
