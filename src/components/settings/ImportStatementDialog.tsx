import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { Loader2, FileText, Image as ImageIcon, Code2, AlertTriangle } from 'lucide-react';

type AccountType = 'bank' | 'card' | 'wallet';

interface ParsedTx {
  amount: number;
  description: string;
  categoryName: string;
  type: 'income' | 'expense' | 'transfer';
  date: string;
  installment_total: number | null;
  is_paid: boolean;
  selected: boolean;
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

export function ImportStatementDialog({ open, onOpenChange, accountType, accountId, accountName }: Props) {
  const { profile, session } = useAuth();
  const { categories, createCategory } = useCategories();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'text' | 'file' | 'json'>('text');
  const [rawText, setRawText] = useState('');
  const [jsonText, setJsonText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [parsed, setParsed] = useState<ParsedTx[]>([]);

  const reset = () => {
    setRawText('');
    setJsonText('');
    setFile(null);
    setParsed([]);
    setTab('text');
  };

  const handleClose = (v: boolean) => {
    if (!v) reset();
    onOpenChange(v);
  };

  const fileToBase64 = (f: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        const base64 = result.split(',')[1] ?? '';
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(f);
    });

  const handleAnalyze = async () => {
    setAnalyzing(true);
    try {
      if (!session?.access_token) {
        throw new Error('Sessão expirada. Faça login novamente.');
      }

      const payload: any = { accountName };

      if (tab === 'text') {
        if (!rawText.trim()) throw new Error('Cole o texto do extrato.');
        payload.rawText = rawText;
      } else if (tab === 'file') {
        if (!file) throw new Error('Selecione um arquivo PDF ou imagem.');
        payload.fileBase64 = await fileToBase64(file);
        payload.fileMime = file.type || 'application/pdf';
      } else {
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
          if (typeof t.amount !== 'number' || !isFinite(t.amount) || t.amount <= 0)
            issues.push(`Linha ${i + 1}: amount precisa ser número > 0`);
          if (!t.date || !/^\d{4}-\d{2}-\d{2}$/.test(String(t.date)))
            issues.push(`Linha ${i + 1}: date precisa ser "YYYY-MM-DD"`);
          if (!['income', 'expense', 'transfer'].includes(t.type))
            issues.push(`Linha ${i + 1}: type inválido ("${t.type}")`);
        });
        if (issues.length > 0) {
          throw new Error(issues.slice(0, 5).join(' | ') + (issues.length > 5 ? ` (+${issues.length - 5} outros)` : ''));
        }
        payload.preParsedJson = arr;
      }

      const { data, error } = await supabase.functions.invoke('import-statement', {
        body: payload,
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);

      const txs: ParsedTx[] = ((data as any).transactions || []).map((t: any) => ({ ...t, selected: true }));
      if (txs.length === 0) {
        toast({ title: 'Nenhuma transação encontrada', variant: 'destructive' });
      } else {
        setParsed(txs);
        toast({ title: `${txs.length} transações detectadas`, description: 'Revise antes de importar.' });
      }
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
    // Cria a categoria automaticamente
    try {
      const created = await createCategory.mutateAsync({ name: name.trim(), icon: 'tag', type });
      return created.id;
    } catch (e) {
      console.error('Falha ao criar categoria', name, e);
      return null;
    }
  };

  const handleImport = async () => {
    if (!profile?.household_id) return;
    const selected = parsed.filter((t) => t.selected);
    if (selected.length === 0) {
      toast({ title: 'Selecione ao menos uma transação', variant: 'destructive' });
      return;
    }

    setImporting(true);
    try {
      const pmType = ACCOUNT_TYPE_TO_DB[accountType];
      const rows: any[] = [];

      for (const t of selected) {
        const txType: 'income' | 'expense' = t.type === 'income' ? 'income' : 'expense';
        const categoryId = await resolveCategoryId(t.categoryName, txType);

        rows.push({
          household_id: profile.household_id,
          created_by_profile_id: profile.id,
          payment_method_id: accountId,
          payment_method_type: pmType,
          category_id: categoryId,
          amount: t.amount,
          description: t.description,
          date: t.date,
          installment_total: t.installment_total,
          installment_number: t.installment_total ? 1 : null,
          // Cartão entra como não pago (regra de limite); demais respeitam is_paid da IA
          is_paid: pmType === 'credit_card' ? false : t.is_paid,
          is_transfer: t.type === 'transfer',
        });
      }

      const { error } = await supabase.from('transactions').insert(rows);
      if (error) throw error;

      toast({ title: `${rows.length} transações importadas com sucesso!` });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['credit-card-invoices'] });
      queryClient.invalidateQueries({ queryKey: ['account-balances'] });
      handleClose(false);
    } catch (e: any) {
      toast({ title: 'Erro ao importar', description: e.message, variant: 'destructive' });
    } finally {
      setImporting(false);
    }
  };

  const selectedCount = parsed.filter((t) => t.selected).length;
  const totalSelected = parsed.filter((t) => t.selected).reduce((s, t) => s + t.amount, 0);

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Importar extrato — {accountName}</DialogTitle>
          <DialogDescription>
            Cole texto, faça upload de PDF/imagem ou cole um JSON. A IA categoriza automaticamente.
          </DialogDescription>
        </DialogHeader>

        {parsed.length === 0 ? (
          <div className="space-y-4 overflow-y-auto">
            <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="text"><FileText className="h-4 w-4 mr-2" />Texto</TabsTrigger>
                <TabsTrigger value="file"><ImageIcon className="h-4 w-4 mr-2" />PDF/Imagem</TabsTrigger>
                <TabsTrigger value="json"><Code2 className="h-4 w-4 mr-2" />JSON pronto</TabsTrigger>
              </TabsList>

              <TabsContent value="text" className="space-y-2">
                <Textarea
                  placeholder="Cole aqui o texto do extrato bancário ou da fatura do cartão..."
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  rows={12}
                />
              </TabsContent>

              <TabsContent value="file" className="space-y-2">
                <Input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
                {file && (
                  <p className="text-sm text-muted-foreground">
                    Arquivo: {file.name} ({(file.size / 1024).toFixed(0)} KB)
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  Suporta PDF, JPG, PNG. Máx ~10 MB.
                </p>
              </TabsContent>

              <TabsContent value="json" className="space-y-2">
                <Alert>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription className="text-xs">
                    Campos obrigatórios por item: <code>amount</code> (number &gt; 0), <code>description</code>, <code>date</code> (YYYY-MM-DD), <code>type</code> (income/expense/transfer), <code>categoryName</code>, <code>is_paid</code>. Transferências são importadas como saídas (despesa) — para débito+crédito espelhado, use a tela de Transferências.
                  </AlertDescription>
                </Alert>
                <Textarea
                  placeholder='[{"amount": 150.5, "description": "...", "categoryName": "Alimentação", "type": "expense", "date": "2026-01-15", "installment_total": null, "is_paid": true}]'
                  value={jsonText}
                  onChange={(e) => setJsonText(e.target.value)}
                  rows={12}
                  className="font-mono text-xs"
                />
              </TabsContent>
            </Tabs>
          </div>
        ) : (
          <div className="overflow-y-auto flex-1">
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
                    <TableRow key={i}>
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
                        <div className="flex items-center gap-2">
                          <Input
                            value={t.description}
                            onChange={(e) => updateTx(i, { description: e.target.value })}
                            className="h-8"
                          />
                          {t.type === 'transfer' && (
                            <Badge variant="outline" className="text-xs whitespace-nowrap">
                              Transfer → despesa
                            </Badge>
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
                            {/* Categoria sugerida pela IA (pode não existir ainda) */}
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
