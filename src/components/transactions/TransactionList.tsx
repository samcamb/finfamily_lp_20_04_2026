import { Transaction } from '@/hooks/useTransactions';
import { Category } from '@/hooks/useCategories';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { MoreHorizontal, Pencil, Trash2, Copy, Building2, CreditCard, Wallet, FileText, ThumbsUp, ThumbsDown, RefreshCw, ArrowUp, ArrowDown } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/EmptyState';
import { renderCategoryIcon } from '@/components/ui/icon-picker';
import { useAllPaymentMethods } from '@/hooks/usePaymentMethods';
import { InlineCategorySelect } from './InlineCategorySelect';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { formatBRL } from '@/lib/currency';
import { PersonalBankerBadge } from '@/components/PersonalBankerBadge';

interface TransactionListProps {
  transactions: Transaction[];
  isLoading: boolean;
  onEdit: (transaction: Transaction) => void;
  onDelete: (id: string) => void;
  onTogglePaid?: (id: string, currentIsPaid: boolean) => void;
  onDuplicate?: (transaction: Transaction) => void;
  onChangeCategory?: (id: string, categoryId: string) => void;
  categories?: Category[];
  sortField?: 'date' | 'amount' | 'description';
  sortDirection?: 'asc' | 'desc';
  onSort?: (field: 'date' | 'amount' | 'description') => void;
}

export function TransactionList({ transactions, isLoading, onEdit, onDelete, onTogglePaid, onDuplicate, onChangeCategory, categories = [], sortField, sortDirection, onSort }: TransactionListProps) {
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const { accounts, cards, wallets } = useAllPaymentMethods();
  const navigate = useNavigate();

  const getPaymentMethodName = (transaction: Transaction) => {
    if (!transaction.payment_method_id || !transaction.payment_method_type) return null;
    switch (transaction.payment_method_type) {
      case 'bank_account': return accounts.find(a => a.id === transaction.payment_method_id)?.name;
      case 'credit_card': return cards.find(c => c.id === transaction.payment_method_id)?.name;
      case 'wallet': return wallets.find(w => w.id === transaction.payment_method_id)?.name;
      default: return null;
    }
  };

  const getPaymentMethodIcon = (type: 'bank_account' | 'credit_card' | 'wallet' | null) => {
    switch (type) {
      case 'bank_account': return <Building2 className="h-3 w-3" />;
      case 'credit_card': return <CreditCard className="h-3 w-3" />;
      case 'wallet': return <Wallet className="h-3 w-3" />;
      default: return null;
    }
  };

  const SortIcon = ({ field }: { field: 'date' | 'amount' | 'description' }) => {
    if (sortField !== field) return null;
    return sortDirection === 'asc' ? <ArrowUp className="h-3 w-3 ml-1" /> : <ArrowDown className="h-3 w-3 ml-1" />;
  };

  if (isLoading) {
    return (
      <div className="rounded-xl border bg-card">
        <div className="p-4 space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="flex items-center gap-4">
              <Skeleton className="h-8 w-8 rounded-full" />
              <div className="space-y-2 flex-1">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3 w-1/4" />
              </div>
              <Skeleton className="h-4 w-20" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (transactions.length === 0) {
    return <EmptyState />;
  }

  return (
    <TooltipProvider>
      <>
        <div className="rounded-xl border bg-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">Status</TableHead>
                <TableHead
                  className={cn("cursor-pointer select-none", onSort && "hover:text-foreground")}
                  onClick={() => onSort?.('description')}
                >
                  <span className="flex items-center">Descrição<SortIcon field="description" /></span>
                </TableHead>
                <TableHead className="hidden sm:table-cell">Categoria</TableHead>
                <TableHead className="hidden lg:table-cell">Conta</TableHead>
                <TableHead
                  className={cn("hidden sm:table-cell cursor-pointer select-none", onSort && "hover:text-foreground")}
                  onClick={() => onSort?.('date')}
                >
                  <span className="flex items-center">Data<SortIcon field="date" /></span>
                </TableHead>
                <TableHead
                  className={cn("text-right cursor-pointer select-none", onSort && "hover:text-foreground")}
                  onClick={() => onSort?.('amount')}
                >
                  <span className="flex items-center justify-end">Valor<SortIcon field="amount" /></span>
                </TableHead>
                <TableHead className="w-10"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transactions.map((transaction) => {
                const isInvoice = (transaction as any).isInvoiceConsolidated === true;
                const invoiceCardId = (transaction as any).invoiceCardId as string | undefined;
                const isCard = transaction.payment_method_type === 'credit_card';
                const hideThumbs = isInvoice || isCard;
                const hideActions = isInvoice;
                const handleRowClick = () => {
                  if (isInvoice && invoiceCardId) {
                    // invoice_date is the due date (YYYY-MM-DD); pass YYYY-MM as target month
                    const targetMonth = transaction.date ? transaction.date.slice(0, 7) : '';
                    const qs = targetMonth ? `?month=${targetMonth}` : '';
                    navigate(`/invoices/${invoiceCardId}${qs}`);
                  } else if (!hideActions) {
                    onEdit(transaction);
                  }
                };
                return (
                <TableRow
                  key={transaction.id}
                  className={cn(
                    !transaction.is_paid && !hideThumbs ? 'bg-warning/5' : '',
                    (isInvoice || !hideActions) && 'cursor-pointer hover:bg-muted/50 transition-colors'
                  )}
                  onClick={handleRowClick}
                >
                  {/* Status column - thumbs (hidden for credit cards & invoice rows) */}
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    {!hideThumbs ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            onClick={() => onTogglePaid?.(transaction.id, transaction.is_paid)}
                            className="p-1 rounded hover:bg-muted transition-colors"
                          >
                            {transaction.is_paid ? (
                              <ThumbsUp className="h-4 w-4 text-success" />
                            ) : (
                              <ThumbsDown className="h-4 w-4 text-muted-foreground" />
                            )}
                          </button>
                        </TooltipTrigger>
                        <TooltipContent>{transaction.is_paid ? 'Pago' : 'Pendente'}</TooltipContent>
                      </Tooltip>
                    ) : (
                      <CreditCard className="h-4 w-4 text-muted-foreground" />
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-medium">{transaction.description || 'Sem descrição'}</p>
                          {isInvoice && (
                            <Badge variant="secondary" className="text-[10px] font-normal px-1.5 py-0">
                              Fatura
                            </Badge>
                          )}
                          {!isInvoice && transaction.profile?.first_name && (
                            <Badge variant="outline" className="text-[10px] font-normal px-1.5 py-0">
                              {transaction.profile.first_name}
                            </Badge>
                          )}
                          {!isInvoice && <PersonalBankerBadge actedByAdminId={(transaction as any).acted_by_admin_id} />}
                          {/* Recurring icon */}
                          {!isInvoice && (transaction as any).recurring_transaction_id && (
                            <Tooltip>
                              <TooltipTrigger><RefreshCw className="h-3.5 w-3.5 text-primary" /></TooltipTrigger>
                              <TooltipContent>Conta Fixa</TooltipContent>
                            </Tooltip>
                          )}
                          {/* Installment badge */}
                          {!isInvoice && transaction.installment_total && transaction.installment_total > 1 && (
                            <Badge variant="outline" className="text-xs font-normal">
                              {transaction.installment_number}/{transaction.installment_total}
                            </Badge>
                          )}
                          {/* Receipt link */}
                          {!isInvoice && transaction.receipt_url && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <a
                                  href={transaction.receipt_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-primary hover:text-primary/80"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <FileText className="h-4 w-4" />
                                </a>
                              </TooltipTrigger>
                              <TooltipContent>Ver Comprovante</TooltipContent>
                            </Tooltip>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground sm:hidden">
                          {transaction.category?.name} • {new Date(transaction.date + 'T00:00:00').toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell" onClick={(e) => e.stopPropagation()}>
                    {!isInvoice && onChangeCategory && categories.length > 0 ? (
                      <InlineCategorySelect
                        current={transaction.category as any}
                        categories={categories}
                        onChange={(categoryId) => onChangeCategory(transaction.id, categoryId)}
                      />
                    ) : transaction.category && !isInvoice ? (
                      <Badge variant={transaction.category.type === 'income' ? 'default' : 'secondary'} className="gap-1">
                        {renderCategoryIcon(transaction.category.icon, 'h-3 w-3')}
                        {transaction.category.name}
                      </Badge>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {(() => {
                      const paymentMethodName = getPaymentMethodName(transaction);
                      return paymentMethodName ? (
                        <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                          {getPaymentMethodIcon(transaction.payment_method_type)}
                          <span>{paymentMethodName}</span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      );
                    })()}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-muted-foreground">
                    {new Date(transaction.date + 'T00:00:00').toLocaleDateString('pt-BR')}
                  </TableCell>
                  <TableCell className="text-right">
                    <span className={`font-semibold ${transaction.category?.type === 'income' ? 'text-success' : 'text-destructive'}`}>
                      {transaction.category?.type === 'income' ? '+' : '-'} {formatBRL(Number(transaction.amount))}
                    </span>
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    {!hideActions && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => onEdit(transaction)}>
                            <Pencil className="h-4 w-4 mr-2" />
                            Editar
                          </DropdownMenuItem>
                          {onDuplicate && (
                            <DropdownMenuItem onClick={() => onDuplicate(transaction)}>
                              <Copy className="h-4 w-4 mr-2" />
                              Duplicar
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            onClick={() => setDeleteId(transaction.id)}
                            className="text-destructive focus:text-destructive"
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Excluir
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </TableCell>
                </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir transação?</AlertDialogTitle>
              <AlertDialogDescription>
                Esta ação não pode ser desfeita. A transação será permanentemente removida.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (deleteId) {
                    onDelete(deleteId);
                    setDeleteId(null);
                  }
                }}
                className="bg-destructive hover:bg-destructive/90"
              >
                Excluir
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </>
    </TooltipProvider>
  );
}
