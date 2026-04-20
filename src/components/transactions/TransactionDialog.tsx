import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { renderCategoryIcon } from "@/components/ui/icon-picker";
import { ResponsiveDialog } from "@/components/ui/responsive-dialog";
import { Transaction } from "@/hooks/useTransactions";
import { Category } from "@/hooks/useCategories";
import { useAllPaymentMethods } from "@/hooks/usePaymentMethods";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Building2, CreditCard, Wallet, Link, ThumbsUp, ThumbsDown, CalendarClock, Layers } from "lucide-react";
import { calculateInvoiceDate } from "@/lib/invoice-utils";

const transactionSchema = z.object({
  description: z.string().min(1, "Descrição é obrigatória").max(255),
  amount: z.coerce.number().positive("O valor deve ser positivo"),
  date: z.string().min(1, "Data é obrigatória"),
  category_id: z.string().optional(),
  payment_method_id: z.string().optional(),
  is_paid: z.boolean().default(true),
  receipt_url: z.string().url().optional().or(z.literal("")),
  installment_total: z.coerce.number().min(1).max(48).optional(),
  repeat_type: z.enum(["none", "fixed", "installment"]).default("none"),
  frequency: z.enum(["monthly", "quarterly", "semiannual", "annual"]).default("monthly"),
});

type TransactionFormData = z.infer<typeof transactionSchema>;

interface SubmitData {
  amount: number;
  description?: string;
  date: string;
  category_id?: string;
  payment_method_id?: string;
  payment_method_type?: "bank_account" | "credit_card" | "wallet";
  is_paid?: boolean;
  receipt_url?: string;
  installment_total?: number;
  applyToInstallmentGroup?: { groupId: string; patch: Record<string, any> };
}

interface TransactionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction?: Transaction | null;
  categories?: Category[];
  onSubmit?: (data: SubmitData) => Promise<void>;
  isSubmitting?: boolean;
  preselectedPaymentMethod?: {
    type: "bank_account" | "credit_card" | "wallet";
    id: string;
  };
}

export function TransactionDialog({
  open,
  onOpenChange,
  transaction = null,
  categories = [],
  onSubmit,
  isSubmitting = false,
  preselectedPaymentMethod,
}: TransactionDialogProps) {
  const { accounts, cards, wallets } = useAllPaymentMethods();

  const form = useForm<TransactionFormData>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      amount: 0,
      description: "",
      date: format(new Date(), "yyyy-MM-dd"),
      category_id: "",
      payment_method_id: "",
      is_paid: true,
      receipt_url: "",
      installment_total: 2,
      repeat_type: "none",
      frequency: "monthly",
    },
  });

  const repeatType = form.watch("repeat_type");

  // Estado: aplicar mudança de categoria a todas as parcelas (default true quando há grupo)
  const hasInstallmentGroup = !!(transaction && transaction.installment_group_id && (transaction.installment_total || 0) > 1);
  const [applyToAllInstallments, setApplyToAllInstallments] = useState(true);

  useEffect(() => {
    if (transaction) {
      form.reset({
        amount: Number(transaction.amount),
        description: transaction.description || "",
        date: transaction.date,
        category_id: transaction.category_id || "",
        payment_method_id: transaction.payment_method_id || "",
        is_paid: transaction.is_paid,
        receipt_url: transaction.receipt_url || "",
        installment_total: transaction.installment_total || 2,
        repeat_type: transaction.installment_total && transaction.installment_total > 1 ? "installment" : "none",
        frequency: "monthly",
      });
      setApplyToAllInstallments(true);
    } else {
      form.reset({
        amount: 0,
        description: "",
        date: format(new Date(), "yyyy-MM-dd"),
        category_id: "",
        payment_method_id: preselectedPaymentMethod?.id || "",
        is_paid: true,
        receipt_url: "",
        installment_total: 2,
        repeat_type: "none",
        frequency: "monthly",
      });
    }
  }, [transaction, form, preselectedPaymentMethod]);

  const watchedCategory = form.watch("category_id");
  const categoryChanged = hasInstallmentGroup && watchedCategory !== (transaction?.category_id || "");

  const handleSubmit = async (data: TransactionFormData) => {
    let paymentMethodType: "bank_account" | "credit_card" | "wallet" | undefined;

    if (data.payment_method_id) {
      if (accounts.some((a) => a.id === data.payment_method_id)) paymentMethodType = "bank_account";
      else if (cards.some((c) => c.id === data.payment_method_id)) paymentMethodType = "credit_card";
      else if (wallets.some((w) => w.id === data.payment_method_id)) paymentMethodType = "wallet";
    }

    // Se categoria mudou e usuário marcou "aplicar a todas", envia info pro caller
    const shouldPropagate =
      hasInstallmentGroup &&
      applyToAllInstallments &&
      data.category_id !== (transaction?.category_id || "") &&
      !!transaction?.installment_group_id;

    await onSubmit?.({
      amount: data.amount,
      description: data.description || undefined,
      date: data.date,
      category_id: data.category_id || undefined,
      payment_method_id: data.payment_method_id || undefined,
      payment_method_type: paymentMethodType,
      // Credit card purchases stay unpaid until the consolidated invoice is paid;
      // this is what restores the card's available limit on payment.
      is_paid: paymentMethodType === 'credit_card' ? false : data.is_paid,
      receipt_url: data.receipt_url || undefined,
      installment_total: data.repeat_type === "installment" ? data.installment_total : undefined,
      applyToInstallmentGroup: shouldPropagate
        ? {
            groupId: transaction!.installment_group_id!,
            patch: { category_id: data.category_id || null },
          }
        : undefined,
    });
  };

  const incomeCategories = categories.filter((c) => c.type === "income");
  const expenseCategories = categories.filter((c) => c.type === "expense");

  // Group expense categories for display
  const variaveisExpenses = expenseCategories.filter(c => c.budget_group === 'variaveis');
  const nonVariaveisExpenses = expenseCategories.filter(c => c.budget_group && c.budget_group !== 'variaveis');
  const ungroupedExpenses = expenseCategories.filter(c => !c.budget_group);

  const getPaymentMethodIcon = (type: "bank_account" | "credit_card" | "wallet") => {
    switch (type) {
      case "bank_account":
        return <Building2 className="h-4 w-4 mr-2" />;
      case "credit_card":
        return <CreditCard className="h-4 w-4 mr-2" />;
      case "wallet":
        return <Wallet className="h-4 w-4 mr-2" />;
    }
  };

  const isPaid = form.watch("is_paid");

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={transaction ? "Editar Lançamento" : "Novo Lançamento"}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
          {/* Description */}
          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Descrição *</FormLabel>
                <FormControl>
                  <Input placeholder="Ex: Compras no supermercado" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Amount + Date side by side */}
          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Valor</FormLabel>
                  <FormControl>
                    <CurrencyInput
                      value={field.value}
                      onChange={field.onChange}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Data</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          {/* Invoice preview when a credit card is selected */}
          {(() => {
            const selectedPmId = form.watch("payment_method_id");
            const selectedDate = form.watch("date");
            const selectedCard = cards.find((c) => c.id === selectedPmId);
            if (!selectedCard || !selectedDate) return null;
            const invoiceDateStr = calculateInvoiceDate(
              "credit_card",
              selectedCard.closing_day,
              selectedCard.due_day,
              selectedDate
            );
            const invoiceDate = new Date(invoiceDateStr + "T00:00:00");
            const monthLabel = format(invoiceDate, "MMMM 'de' yyyy", { locale: ptBR });
            const dueLabel = format(invoiceDate, "dd/MM/yyyy");
            return (
              <div className="flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm">
                <CalendarClock className="h-4 w-4 mt-0.5 text-primary shrink-0" />
                <div className="flex-1">
                  <p className="font-medium text-foreground">
                    Entrará na fatura de <span className="capitalize">{monthLabel}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">Vencimento em {dueLabel}</p>
                </div>
              </div>
            );
          })()}

          {/* Payment Method + Category side by side */}
          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={form.control}
              name="payment_method_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Conta/Cartão</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {accounts.length > 0 && (
                        <>
                          <SelectItem value="header-bank" disabled className="font-semibold text-muted-foreground">
                            <span className="flex items-center">
                              <Building2 className="h-4 w-4 mr-2" />
                              Contas
                            </span>
                          </SelectItem>
                          {accounts.map((acc) => (
                            <SelectItem key={acc.id} value={acc.id}>
                              <span className="flex items-center">
                                {getPaymentMethodIcon("bank_account")}
                                {acc.name}
                              </span>
                            </SelectItem>
                          ))}
                        </>
                      )}
                      {cards.length > 0 && (
                        <>
                          <SelectItem value="header-card" disabled className="font-semibold text-muted-foreground">
                            <span className="flex items-center">
                              <CreditCard className="h-4 w-4 mr-2" />
                              Cartões
                            </span>
                          </SelectItem>
                          {cards.map((card) => (
                            <SelectItem key={card.id} value={card.id}>
                              <span className="flex items-center">
                                {getPaymentMethodIcon("credit_card")}
                                {card.name}
                              </span>
                            </SelectItem>
                          ))}
                        </>
                      )}
                      {wallets.length > 0 && (
                        <>
                          <SelectItem value="header-wallet" disabled className="font-semibold text-muted-foreground">
                            <span className="flex items-center">
                              <Wallet className="h-4 w-4 mr-2" />
                              Carteiras
                            </span>
                          </SelectItem>
                          {wallets.map((w) => (
                            <SelectItem key={w.id} value={w.id}>
                              <span className="flex items-center">
                                {getPaymentMethodIcon("wallet")}
                                {w.name}
                              </span>
                            </SelectItem>
                          ))}
                        </>
                      )}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="category_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Categoria</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {incomeCategories.length > 0 && (
                        <>
                          <SelectItem value="header-income" disabled className="font-semibold text-success">
                            Receitas
                          </SelectItem>
                          {incomeCategories.map((cat) => (
                            <SelectItem key={cat.id} value={cat.id}>
                              <span className="flex items-center gap-2">
                                {renderCategoryIcon(cat.icon, "h-3.5 w-3.5")}
                                {cat.name}
                              </span>
                            </SelectItem>
                          ))}
                        </>
                      )}
                      {expenseCategories.length > 0 && (
                        <>
                          <SelectItem value="header-expense" disabled className="font-semibold text-destructive">
                            Despesas
                          </SelectItem>
                          {nonVariaveisExpenses.map((cat) => (
                            <SelectItem key={cat.id} value={cat.id}>
                              <span className="flex items-center gap-2">
                                {renderCategoryIcon(cat.icon, "h-3.5 w-3.5")}
                                {cat.name}
                              </span>
                            </SelectItem>
                          ))}
                          {variaveisExpenses.length > 0 && (
                            <>
                              <SelectItem value="header-variaveis" disabled className="font-semibold text-muted-foreground pl-6">
                                ── Variáveis
                              </SelectItem>
                              {variaveisExpenses.map((cat) => (
                                <SelectItem key={cat.id} value={cat.id}>
                                  <span className="flex items-center gap-2 pl-2">
                                    {renderCategoryIcon(cat.icon, "h-3.5 w-3.5")}
                                    {cat.name}
                                  </span>
                                </SelectItem>
                              ))}
                            </>
                          )}
                          {ungroupedExpenses.map((cat) => (
                            <SelectItem key={cat.id} value={cat.id}>
                              <span className="flex items-center gap-2">
                                {renderCategoryIcon(cat.icon, "h-3.5 w-3.5")}
                                {cat.name}
                              </span>
                            </SelectItem>
                          ))}
                        </>
                      )}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          {/* Aplicar mudança de categoria a todas as parcelas da compra */}
          {categoryChanged && (
            <div className="flex items-start gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
              <Checkbox
                id="apply-to-installments"
                checked={applyToAllInstallments}
                onCheckedChange={(v) => setApplyToAllInstallments(v === true)}
                className="mt-0.5"
              />
              <label htmlFor="apply-to-installments" className="flex-1 cursor-pointer text-sm">
                <span className="flex items-center gap-2 font-medium text-foreground">
                  <Layers className="h-4 w-4 text-primary" />
                  Aplicar a todas as {transaction?.installment_total} parcelas desta compra
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  A nova categoria será aplicada em todas as parcelas vinculadas.
                </span>
              </label>
            </div>
          )}

          {/* Repeat type (fixed / installment) — hidden in edit mode for installments
              (changing parcelamento on an existing parcel doesn't make sense; use the
               "apply to all" checkbox instead). */}
          {!transaction && (
            <FormField
              control={form.control}
              name="repeat_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Repetir</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="none">Não repetir</SelectItem>
                      <SelectItem value="fixed">Conta fixa (recorrente)</SelectItem>
                      <SelectItem value="installment">Parcelado</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          {/* If fixed: frequency select */}
          {repeatType === "fixed" && !transaction && (
            <FormField
              control={form.control}
              name="frequency"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Frequência</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="monthly">Mensal</SelectItem>
                      <SelectItem value="quarterly">Trimestral</SelectItem>
                      <SelectItem value="semiannual">Semestral</SelectItem>
                      <SelectItem value="annual">Anual</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          {/* If installment: number of installments */}
          {repeatType === "installment" && !transaction && (
            <FormField
              control={form.control}
              name="installment_total"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Número de Parcelas</FormLabel>
                  <FormControl>
                    <Input type="number" min="2" max="48" inputMode="numeric" {...field} />
                  </FormControl>

                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          {/* Status toggle with thumbs - hidden for credit card transactions */}
          {(() => {
            const selectedPmId = form.watch("payment_method_id");
            const isCard = !!selectedPmId && cards.some((c) => c.id === selectedPmId);
            if (isCard) return null;
            return (
              <FormField
                control={form.control}
                name="is_paid"
                render={({ field }) => (
                  <div className="flex items-center justify-between rounded-lg border p-3">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Status</FormLabel>
                      <p className="text-sm text-muted-foreground">{field.value ? "Pago" : "Pendente"}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => field.onChange(!field.value)}
                      className="p-2 rounded-lg hover:bg-muted transition-colors"
                    >
                      {field.value ? (
                        <ThumbsUp className="h-6 w-6 text-success" />
                      ) : (
                        <ThumbsDown className="h-6 w-6 text-muted-foreground" />
                      )}
                    </button>
                  </div>
                )}
              />
            );
          })()}

          {/* Receipt URL */}
          <FormField
            control={form.control}
            name="receipt_url"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-center gap-2">
                  <Link className="h-4 w-4" />
                  Comprovante (opcional)
                </FormLabel>
                <FormControl>
                  <Input type="url" placeholder="https://t.me/..." {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Salvando..." : transaction ? "Atualizar" : "Criar"}
            </Button>
          </div>
        </form>
      </Form>
    </ResponsiveDialog>
  );
}
