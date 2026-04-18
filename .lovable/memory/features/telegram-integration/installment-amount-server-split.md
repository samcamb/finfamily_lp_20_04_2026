---
name: Telegram Installment Amount Server Split
description: n8n handler always treats Telegram amount as total purchase price and divides by installments server-side
type: feature
---
No `n8n-transaction-handler/index.ts`, no MODO PARCELAMENTO, o `amount` recebido é tratado como **valor TOTAL da compra** e dividido por `parsedInstallments` no servidor (arredondado a 2 casas, com ajuste de centavos na última parcela). Isso é "à prova de prompt": mesmo se o agente IA do n8n mandar o valor errado interpretando "1000 em 10x" como 1000/parcela, o servidor corrige. O importador de fatura em massa NÃO usa este caminho — continua mandando o valor já dividido por parcela. Reforço no prompt do agente n8n: `amount = valor TOTAL da compra, não da parcela`.
