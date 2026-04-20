import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useEffectiveHousehold } from '@/hooks/useEffectiveHousehold';
import { useCategories } from '@/hooks/useCategories';
import { useToast } from '@/hooks/use-toast';
import { useQueryClient } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Loader2, Code2, AlertTriangle, ExternalLink, AlertCircle } from 'lucide-react';

type AccountType = 'bank' | 'card' | 'wallet';

interface ParsedTx {
  amount: number;
  description: string;
  categoryName: string;
  type: 'income' | 'expense' | 'transfer';
  date: string;
  installment_total: number | null;
  installment_number: number | null;
  installment_group_id: string | null;
  is_paid: boolean;
  selected: boolean;
  existsAlready?: boolean;
  existingMatch?: { date: string; amount: number; description: string };
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accountType: AccountType;
  accountId: string;
  accountName: string;
}

const ACCOUNT_TYPE_TO_DB: Record<AccountType, 'bank_account' | 'credit_card' | 'wallet'> = {
  bank: 'bank_account',
  card: 'credit_card',
  wallet: 'wallet',
};

const formatBRL = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

// Normaliza texto: lowercase, sem acento, sem múltiplos espaços, sem pontuação leve
const normalize = (s: string) =>
  (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// Considera similar se as 3 primeiras palavras (>= 3 chars) forem iguais
const isSimilarDescription = (a: string, b: string) => {
  const na = normalize(a);
  const nb = normalize(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  const wa = na.split(' ').filter((w) => w.length >= 3).slice(0, 3).join(' ');
  const wb = nb.split(' ').filter((w) => w.length >= 3).slice(0, 3).join(' ');
  if (!wa || !wb) return false;
  return wa === wb || na.includes(wb) || nb.includes(wa);
};

export function ImportStatementDialog({ open, onOpenChange, accountType, accountId, accountName }: Props) {
  const { profile, session } = useAuth();
  const { effectiveHouseholdId, effectiveProfileId, actedByAdminId } = useEffectiveHousehold();
  const { categories, createCategory } = useCategories();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [jsonText, setJsonText] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [parsed, setParsed] = useState<ParsedTx[]>([]);

  const reset = () => {
    setJsonText('');
    setParsed([]);
  };

  const handleClose = (v: boolean) => {
    if (!v) reset();
    onOpenChange(v);
  };

  const handleAnalyze = async () => {
    setAnalyzing(true);
    try {
      if (!session?.access_token) {
        throw new Error('Sessão expirada. Faça login novamente.');
      }

      const payload: any = { accountName };

      if (!jsonText.trim()) throw new Error('Cole o JSON gerado pelo seu agente.');
      let arr: any;
      try {
        arr = JSON.parse(jsonText);
      } catch {
        throw new Error('JSON inválido — verifique se é um array bem formado.');
      }
      if (!Array.isArray(arr)) throw new Error('O JSON deve ser um array.');
      const issues: string[] = [];
      arr.forEach((t: any, i: number) => {
        if (!t || typeof t !== 'object') return issues.push(`Linha ${i + 1}: item inválido`);
        if (typeof t.amount !== 'number' || !isFinite(t.amount) || t.amount === 0)
          issues.push(`Linha ${i + 1}: amount precisa ser número diferente de 0`);
        if (!t.date || !/^\d{4}-\d{2}-\d{2}$/.test(String(t.date)))
          issues.push(`Linha ${i + 1}: date precisa ser "YYYY-MM-DD"`);
        if (!['income', 'expense', 'transfer'].includes(t.type))
          issues.push(`Linha ${i + 1}: type inválido ("${t.type}")`);
      });
      if (issues.length > 0) {
        throw new Error(issues.slice(0, 5).join(' | ') + (issues.length > 5 ? ` (+${issues.length - 5} outros)` : ''));
      }
      // Defesa em profundidade: linha negativa em despesa = estorno → vira receita com valor positivo
      arr = arr.map((t: any) => {
        if (typeof t.amount === 'number' && t.amount < 0 && t.type === 'expense') {
          const desc = String(t.description || '').trim();
          return {
            ...t,
            amount: Math.abs(t.amount),
            type: 'income',
            description: desc.toLowerCase().startsWith('estorno') ? desc : `Estorno - ${desc}`,
          };
        }
        // Garante valor sempre positivo para qualquer outro caso
        return { ...t, amount: Math.abs(t.amount) };
      });
      payload.preParsedJson = arr;

      const { data, error } = await supabase.functions.invoke('import-statement', {
        body: payload,
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);

      const rawTxs = (data as any).transactions || [];
      const txs: ParsedTx[] = rawTxs.map((t: any) => {
        // Auto-detecta "(NN/MM)" na descrição se IA não enviou installment_number
        let instCurrent = t.installment_number ?? null;
        let instTotal = t.installment_total ?? null;
        const m = String(t.description || '').match(/\((\d{1,2})\s*\/\s*(\d{1,2})\)/);
        if (m) {
          if (!instCurrent) instCurrent = parseInt(m[1], 10);
          if (!instTotal) instTotal = parseInt(m[2], 10);
        }
        return {
          amount: t.amount,
          description: t.description,
          categoryName: t.categoryName,
          type: t.type,
          date: t.date,
          installment_total: instTotal,
          installment_number: instCurrent ?? (instTotal ? 1 : null),
          installment_group_id: t.installment_group_id ?? null,
          is_paid: t.is_paid ?? false,
          selected: true,
        };
      });

      if (txs.length === 0) {
        toast({ title: 'Nenhuma transação encontrada', variant: 'destructive' });
        return;
      }

      // Anti-duplicata: busca transações existentes do household com mesmo valor + data
      let dupCount = 0;
      if (effectiveHouseholdId) {
        const uniqueAmounts = Array.from(new Set(txs.map((t) => t.amount)));
        const uniqueDates = Array.from(new Set(txs.map((t) => t.date)));
        const { data: existing, error: existErr } = await supabase
          .from('transactions')
          .select('date, amount, description')
          .eq('household_id', effectiveHouseholdId)
          .in('amount', uniqueAmounts)
          .in('date', uniqueDates);

        if (existErr) {
          console.warn('Erro buscando duplicatas (seguindo sem checagem):', existErr);
        } else if (existing && existing.length > 0) {
          for (const tx of txs) {
            const match = existing.find(
              (e: any) =>
                Number(e.amount) === Number(tx.amount) &&
                e.date === tx.date &&
                isSimilarDescription(e.description || '', tx.description)
            );
            if (match) {
              tx.existsAlready = true;
              tx.existingMatch = {
                date: match.date,
                amount: Number(match.amount),
                description: match.description || '',
              };
              tx.selected = false;
              dupCount++;
            }
          }
        }
      }

      setParsed(txs);
      toast({
        title: `${txs.length} transações detectadas`,
        description:
          dupCount > 0
            ? `${dupCount} já existem no sistema e foram desmarcadas automaticamente.`
            : 'Revise antes de importar.',
      });
    } catch (e: any) {
      const msg = e?.message || (typeof e === 'string' ? e : 'Erro desconhecido');
      console.error('Analyze error:', e);
      toast({ title: 'Erro na análise', description: msg, variant: 'destructive' });
    } finally {
      setAnalyzing(false);
    }
  };

  const updateTx = (i: number, patch: Partial<ParsedTx>) => {
    setParsed((prev) => prev.map((t, idx) => (idx === i ? { ...t, ...patch } : t)));
  };

  const resolveCategoryId = async (name: string, type: 'income' | 'expense'): Promise<string | null> => {
    const norm = name.trim().toLowerCase();
    const existing = categories.find(
      (c) => c.name.trim().toLowerCase() === norm && c.type === type
    );
    if (existing) return existing.id;
    try {
      const created = await createCategory.mutateAsync({ name: name.trim(), icon: 'tag', type });
      return created.id;
    } catch (e) {
      console.error('Falha ao criar categoria', name, e);
      return null;
    }
  };

  const handleImport = async () => {
    if (!effectiveHouseholdId) return;
    const selected = parsed.filter((t) => t.selected);
    if (selected.length === 0) {
      toast({ title: 'Selecione ao menos uma transação', variant: 'destructive' });
      return;
    }

    setImporting(true);
    try {
      const pmType = ACCOUNT_TYPE_TO_DB[accountType];
      const rows: any[] = [];

      // Cache de installment_group_id por chave (descrição base + total + amount) quando IA não enviar
      const groupCache = new Map<string, string>();
      const groupKey = (t: ParsedTx) => {
        // Tira sufixo "(NN/MM)" da descrição pra agrupar parcelas da mesma compra
        const base = t.description.replace(/\s*\(?\d{1,2}\s*\/\s*\d{1,2}\)?\s*$/i, '').trim();
        return `${normalize(base)}|${t.amount}|${t.installment_total}`;
      };

      // Helper: avança N meses na data ISO yyyy-MM-dd preservando o dia
      const addMonthsISO = (iso: string, months: number) => {
        const d = new Date(iso + 'T12:00:00');
        d.setMonth(d.getMonth() + months);
        return d.toISOString().split('T')[0];
      };

      for (const t of selected) {
        const txType: 'income' | 'expense' = t.type === 'income' ? 'income' : 'expense';
        const categoryId = await resolveCategoryId(t.categoryName, txType);

        let groupId: string | null = t.installment_group_id;
        if (t.installment_total && !groupId) {
          const key = groupKey(t);
          if (!groupCache.has(key)) groupCache.set(key, crypto.randomUUID());
          groupId = groupCache.get(key)!;
        }

        const total = t.installment_total || 0;
        const current = t.installment_number && t.installment_number > 0 ? t.installment_number : 1;

        // Cartão parcelado com installment_total > 1: gerar da parcela atual em diante
        // (NÃO duplica parcelas anteriores que já foram lançadas em faturas passadas)
        if (pmType === 'credit_card' && total > 1 && current < total) {
          const remaining = total - current + 1;
          for (let i = 0; i < remaining; i++) {
            const parcelaNumero = current + i;
            const parcelaDate = addMonthsISO(t.date, i);
            // Limpa "(NN/MM)" do final e recoloca com o número correto da parcela
            const baseDesc = t.description.replace(/\s*\(?\d{1,2}\s*\/\s*\d{1,2}\)?\s*$/i, '').trim();
            const desc = `${baseDesc} (${parcelaNumero}/${total})`;
            rows.push({
              household_id: effectiveHouseholdId,
              created_by_profile_id: effectiveProfileId ?? profile?.id ?? null,
              acted_by_admin_id: actedByAdminId,
              payment_method_id: accountId,
              payment_method_type: pmType,
              category_id: categoryId,
              amount: t.amount,
              description: desc,
              date: parcelaDate,
              installment_total: total,
              installment_number: parcelaNumero,
              installment_group_id: groupId,
              is_paid: false,
              is_transfer: false,
            });
          }
        } else {
          const installmentNumber = total ? current : null;
          rows.push({
            household_id: effectiveHouseholdId,
            created_by_profile_id: effectiveProfileId ?? profile?.id ?? null,
            acted_by_admin_id: actedByAdminId,
            payment_method_id: accountId,
            payment_method_type: pmType,
            category_id: categoryId,
            amount: t.amount,
            description: t.description,
            date: t.date,
            installment_total: t.installment_total,
            installment_number: installmentNumber,
            installment_group_id: groupId,
            // Cartão entra como não pago (regra de limite); demais respeitam is_paid da IA
            is_paid: pmType === 'credit_card' ? false : t.is_paid,
            is_transfer: t.type === 'transfer',
          });
        }
      }

      const { error } = await supabase.from('transactions').insert(rows);
      if (error) throw error;

      toast({ title: `${rows.length} transações importadas com sucesso!` });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['credit-card-invoices'] });
      queryClient.invalidateQueries({ queryKey: ['account-balances'] });
      queryClient.invalidateQueries({ queryKey: ['all-transactions'] });
      handleClose(false);
    } catch (e: any) {
      toast({ title: 'Erro ao importar', description: e.message, variant: 'destructive' });
    } finally {
      setImporting(false);
    }
  };

  const selectedCount = parsed.filter((t) => t.selected).length;
  const totalSelected = parsed.filter((t) => t.selected).reduce((s, t) => s + t.amount, 0);
  const dupTotal = parsed.filter((t) => t.existsAlready).length;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Importar extrato — {accountName}</DialogTitle>
          <DialogDescription>
            Cole o JSON gerado pelo agente externo para importar várias transações de uma vez.
          </DialogDescription>
        </DialogHeader>

        {parsed.length === 0 ? (
          <div className="space-y-4 overflow-y-auto">
            <Button
              variant="outline"
              className="w-full justify-between"
              onClick={() => window.open('https://gemini.google.com/gem/15ecCY-oOmT65MTM1NBGML-6mR-THcs-W?usp=sharing', '_blank', 'noopener,noreferrer')}
            >
              <span className="flex items-center gap-2">
                <Code2 className="h-4 w-4" />
                Abrir agente externo (gerar JSON)
              </span>
              <ExternalLink className="h-4 w-4" />
            </Button>

            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="text-xs space-y-1">
                <div>
                  A conta/cartão de destino é definida pelo botão "Importar" — <strong>não envie <code>accountName</code> no JSON</strong>.
                </div>
                <div>
                  <strong>Campos por item:</strong> <code>amount</code> (number &gt; 0), <code>description</code>, <code>date</code> (YYYY-MM-DD da compra original), <code>type</code> (income/expense/transfer), <code>categoryName</code>, <code>is_paid</code>, <code>installment_total</code>, <code>installment_number</code> (parcela atual exibida na fatura).
                </div>
                <div>
                  <strong>Cartão parcelado:</strong> envie <strong>UMA linha por compra</strong> com <code>installment_number</code> = parcela atual e <code>installment_total</code> = total. O sistema gera automaticamente as parcelas restantes (atual em diante) — não envie linhas separadas para cada mês.
                </div>
                <div>
                  <strong>Anti-duplicata:</strong> antes de importar, o sistema confere valor + data + descrição similar e desmarca automaticamente o que já existe.
                </div>
              </AlertDescription>
            </Alert>
            <Textarea
              placeholder='[{"amount": 250.00, "description": "Curso XPTO", "categoryName": "Lazer", "type": "expense", "date": "2026-04-03", "installment_total": 12, "installment_number": 3, "is_paid": false}]'
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              rows={14}
              className="font-mono text-xs"
            />
          </div>
        ) : (
          <div className="overflow-y-auto flex-1">
            {dupTotal > 0 && (
              <Alert className="mb-3">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="text-xs">
                  <strong>{dupTotal}</strong> de {parsed.length} transações já existem no sistema e foram <strong>desmarcadas</strong>. Marque manualmente se quiser importar mesmo assim.
                </AlertDescription>
              </Alert>
            )}
            <TooltipProvider>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10"></TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead>Descrição</TableHead>
                    <TableHead>Categoria</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parsed.map((t, i) => {
                    const txType: 'income' | 'expense' = t.type === 'income' ? 'income' : 'expense';
                    const availableCategories = categories.filter((c) => c.type === txType);
                    return (
                      <TableRow key={i} className={t.existsAlready ? 'opacity-60' : ''}>
                        <TableCell>
                          <Checkbox
                            checked={t.selected}
                            onCheckedChange={(v) => updateTx(i, { selected: !!v })}
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="date"
                            value={t.date}
                            onChange={(e) => updateTx(i, { date: e.target.value })}
                            className="h-8 w-36"
                          />
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2 flex-wrap">
                            <Input
                              value={t.description}
                              onChange={(e) => updateTx(i, { description: e.target.value })}
                              className="h-8"
                            />
                            {t.installment_total && (
                              <Badge variant="secondary" className="text-xs whitespace-nowrap">
                                {t.installment_number ?? 1}/{t.installment_total}
                              </Badge>
                            )}
                            {t.type === 'transfer' && (
                              <Badge variant="outline" className="text-xs whitespace-nowrap">
                                Transfer → despesa
                              </Badge>
                            )}
                            {t.existsAlready && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Badge variant="destructive" className="text-xs whitespace-nowrap">
                                    Já existe
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent className="text-xs">
                                  <div>Existente: {t.existingMatch?.description}</div>
                                  <div>{t.existingMatch?.date} — {formatBRL(t.existingMatch?.amount || 0)}</div>
                                </TooltipContent>
                              </Tooltip>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Select
                            value={t.categoryName}
                            onValueChange={(v) => updateTx(i, { categoryName: v })}
                          >
                            <SelectTrigger className="h-8 w-44">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {!availableCategories.some(
                                (c) => c.name.toLowerCase() === t.categoryName.toLowerCase()
                              ) && (
                                <SelectItem value={t.categoryName}>
                                  {t.categoryName} (nova)
                                </SelectItem>
                              )}
                              {availableCategories.map((c) => (
                                <SelectItem key={c.id} value={c.name}>
                                  {c.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell className="text-right">
                          <Input
                            type="number"
                            step="0.01"
                            value={t.amount}
                            onChange={(e) => updateTx(i, { amount: Number(e.target.value) })}
                            className={`h-8 w-28 text-right ${
                              t.type === 'income' ? 'text-green-600' : 'text-red-600'
                            }`}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TooltipProvider>
            <div className="mt-3 text-sm text-muted-foreground">
              {selectedCount} de {parsed.length} selecionadas — Total: {formatBRL(totalSelected)}
            </div>
          </div>
        )}

        <DialogFooter className="flex-shrink-0">
          {parsed.length === 0 ? (
            <>
              <Button variant="outline" onClick={() => handleClose(false)}>Cancelar</Button>
              <Button onClick={handleAnalyze} disabled={analyzing}>
                {analyzing && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Analisar
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setParsed([])}>Voltar</Button>
              <Button onClick={handleImport} disabled={importing || selectedCount === 0}>
                {importing && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Importar {selectedCount} transações
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
