

# Plano: Corrigir navegação da fatura ao clicar na linha em Lançamentos

## Regra obrigatória
Antes de mexer, mapear todos os pontos do sistema que tocam navegação de fatura e validar que nada existente quebra. Após implementar, listar onde foi testado.

---

## Decisão revisada

A nomenclatura atual (fatura nomeada pelo **mês de vencimento**) está **correta** e fica como está. O label "Maio 2026" para uma fatura que vence em maio permanece.

**Único bug a corrigir:** ao clicar na linha "Fatura Itaú - 05/2026" na página de Lançamentos (mês de maio), abre `/invoices/[cardId]` mas cai no mês corrente da página `InvoiceDetail`, mostrando a fatura errada.

---

## Solução

### 1) Passar o mês alvo na navegação

**`src/components/transactions/TransactionList.tsx`** (~linha 132-135)
- Trocar `window.location.href = '/invoices/${invoiceCardId}'` por `useNavigate()` do React Router.
- Derivar `targetMonth = format(invoice_date, 'yyyy-MM')` (mês de vencimento).
- Navegar para: `/invoices/${cardId}?month=${targetMonth}`.

### 2) Ler o mês alvo em InvoiceDetail

**`src/pages/InvoiceDetail.tsx`**
- Ler `?month=YYYY-MM` via `useSearchParams`.
- Inicializar `monthOffset` com:
  ```ts
  const today = new Date();
  const initialOffset = monthParam
    ? (targetYear - today.getFullYear()) * 12 + (targetMonth - today.getMonth())
    : 0;
  ```
- Setas `< >` continuam funcionando normalmente a partir desse offset inicial.

---

## Arquivos afetados

| # | Arquivo | Mudança |
|---|---|---|
| 1 | `src/components/transactions/TransactionList.tsx` | `useNavigate` + query string `?month=YYYY-MM` |
| 2 | `src/pages/InvoiceDetail.tsx` | Ler `?month` e calcular `monthOffset` inicial |

**Nada mais muda.** Sem migrations, sem novos helpers, sem mexer em hooks de fatura, sem renomear labels.

---

## QA obrigatório

1. **Cenário do bug**: Lançamentos no mês 05/2026 → linha "Fatura Itaú - 05/2026" → clicar → abre `/invoices/itau?month=2026-05` → mostra fatura de maio (vencimento 03/05) ✓
2. **Mês passado**: Lançamentos no mês 03/2026 → linha "Fatura X - 03/2026" → clicar → abre fatura de março ✓
3. **Mês futuro**: Lançamentos em 08/2026 → clicar → abre fatura de agosto ✓
4. **Sidebar "Cartão Itaú"**: navegar direto via menu → continua abrindo no mês corrente (sem `?month`) ✓
5. **Setas `< >` em InvoiceDetail**: a partir do mês recebido por query string, navegam para mês anterior/próximo corretamente
6. **Dashboard "Próximas Faturas"** (se houver clique pra fatura): comportamento atual preservado
7. **Pagamento parcial**: linha "Fatura X - MM/AAAA (R$ X de R$ Y pago)" → clique abre o mês correto
8. **Mobile (375px)**: clique funciona, navegação igual desktop
9. **Fase 2 (estornos, pagamentos, edição)**: continua funcionando
10. **Fase 3 (Personal Banker)**: impersonation/banner/badges intactos

## O que NÃO muda
- Schema do banco
- Função SQL `calculate_invoice_date`
- Hook `useCreditCardInvoices` (label continua mês de vencimento)
- `Transactions.tsx` consolidação (label continua `MM/yyyy` do vencimento)
- RLS / Edge Functions / Telegram
- Lógica de soma, pagamentos parciais, estornos

## Riscos e mitigação
- **Risco**: `monthOffset` calculado errado para meses muito distantes. **Mitigação**: fórmula simples `(yA - yB)*12 + (mA - mB)`, validada com 3 cenários (passado/atual/futuro) no QA.
- **Risco**: `useNavigate` não disponível em `TransactionList` (componente puro). **Mitigação**: já é usado em outros componentes da pasta; importar de `react-router-dom`.

