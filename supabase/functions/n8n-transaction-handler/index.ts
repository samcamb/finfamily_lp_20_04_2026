import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Helper: Normaliza texto (Remove acentos, caixa baixa, trim)
const normalizeText = (text: string): string =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST")
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: corsHeaders });

  try {
    const body = await req.json();
    const { action, secret } = body;

    const expectedSecret = Deno.env.get("N8N_WEBHOOK_SECRET");
    if (!expectedSecret || secret !== expectedSecret) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    if (action === "get_user") return await handleGetUser(supabase, body);
    if (action === "create_transaction") return await handleCreateTransaction(supabase, body);
    if (action === "mark_paid") return await handleMarkPaid(supabase, body);

    return new Response(JSON.stringify({ error: "Invalid action" }), { status: 400, headers: corsHeaders });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("Edge function error:", errorMessage);
    return new Response(JSON.stringify({ error: "Internal server error", details: errorMessage }), {
      status: 500,
      headers: corsHeaders,
    });
  }
});

// =================================================================================
// 🔍 HELPERS OTIMIZADOS
// =================================================================================

async function findAccount(supabase: any, householdId: string, searchName: string, firstName: string, autoCreate = true) {
  const searchLower = searchName.toLowerCase();
  const searchNorm = normalizeText(searchName);

  // Executa buscas em paralelo
  const [cardsResult, banksResult, walletsResult] = await Promise.all([
    supabase.from("credit_cards").select("id, name").eq("household_id", householdId).limit(10),
    supabase.from("bank_accounts").select("id, name").eq("household_id", householdId).limit(10),
    supabase.from("wallets").select("id, name").eq("household_id", householdId).limit(10),
  ]);

  const allAccounts = [
    ...(cardsResult.data || []).map((a: any) => ({ ...a, type: "credit_card" })),
    ...(banksResult.data || []).map((a: any) => ({ ...a, type: "bank_account" })),
    ...(walletsResult.data || []).map((a: any) => ({ ...a, type: "wallet" })),
  ];

  // Busca exata/parcial por nome da conta (com e sem acento)
  const nameMatch = allAccounts.find((a) => {
    const accNorm = normalizeText(a.name);
    return accNorm.includes(searchNorm) || searchNorm.includes(accNorm);
  });
  if (nameMatch) return nameMatch;

  // Busca por nome do dono (fallback)
  const firstNameNorm = normalizeText(firstName);
  const ownerMatch = allAccounts.find((a) => normalizeText(a.name).includes(firstNameNorm));
  if (ownerMatch) return ownerMatch;

  if (allAccounts.length > 0) return allAccounts[0];

  // Auto-criar conta bancária se não existe nenhuma
  if (autoCreate) {
    const isCard = searchNorm.includes("cartao") || searchNorm.includes("credito") || searchNorm.includes("credit");
    const isWallet = searchNorm.includes("carteira") || searchNorm.includes("dinheiro") || searchNorm.includes("cash");

    if (isWallet) {
      const { data } = await supabase
        .from("wallets")
        .insert({ name: searchName, household_id: householdId, balance: 0 })
        .select("id, name")
        .single();
      return data ? { ...data, type: "wallet" } : null;
    }

    if (isCard) {
      const { data } = await supabase
        .from("credit_cards")
        .insert({ name: searchName, household_id: householdId })
        .select("id, name")
        .single();
      return data ? { ...data, type: "credit_card" } : null;
    }

    // Default: cria conta bancária
    const { data } = await supabase
      .from("bank_accounts")
      .insert({ name: searchName, household_id: householdId, balance: 0 })
      .select("id, name")
      .single();
    return data ? { ...data, type: "bank_account" } : null;
  }

  return null;
}

async function resolveCategory(supabase: any, householdId: string, type: string, name: string) {
  const { data: existing } = await supabase
    .from("categories")
    .select("id")
    .eq("household_id", householdId)
    .eq("type", type)
    .ilike("name", name)
    .limit(1);

  if (existing?.length) return existing[0].id;

  const { data: newCat } = await supabase
    .from("categories")
    .insert({ name, type, household_id: householdId, icon: "tag" })
    .select("id")
    .single();

  return newCat?.id;
}

// =================================================================================
// 👤 GET USER
// =================================================================================
async function handleGetUser(supabase: any, body: any) {
  const { telegramChatId } = body;
  if (!telegramChatId)
    return new Response(JSON.stringify({ error: "Missing telegramChatId" }), { status: 400, headers: corsHeaders });

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, first_name, household_id")
    .eq("telegram_chat_id", telegramChatId)
    .maybeSingle();

  if (!profile) return new Response(JSON.stringify({ error: "User not found" }), { status: 404, headers: corsHeaders });

  return new Response(
    JSON.stringify({ userId: profile.id, householdId: profile.household_id, firstName: profile.first_name }),
    { status: 200, headers: corsHeaders },
  );
}

// =================================================================================
// 📝 CREATE TRANSACTION (SIMPLIFICADO E RÁPIDO)
// =================================================================================
async function handleCreateTransaction(supabase: any, body: any) {
  const {
    telegramChatId,
    amount,
    description,
    categoryName,
    accountName,
    type,
    date,
    is_paid,
    installment_total,
    toAccountName,
  } = body;

  if (!telegramChatId || amount === undefined || !type) {
    return new Response(JSON.stringify({ error: "Missing required fields" }), { status: 400, headers: corsHeaders });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, household_id, first_name")
    .eq("telegram_chat_id", telegramChatId)
    .maybeSingle();

  if (!profile?.household_id) {
    return new Response(JSON.stringify({ error: "User/Household not found" }), { status: 404, headers: corsHeaders });
  }

  const { id: userId, household_id: householdId, first_name: firstName } = profile;
  const transactionDate = date ? new Date(date).toISOString() : new Date().toISOString();

  // --- MODO TRANSFERÊNCIA ---
  if (type === "transfer" && toAccountName) {
    const [fromAcc, toAcc] = await Promise.all([
      findAccount(supabase, householdId, accountName || "Carteira", firstName),
      findAccount(supabase, householdId, toAccountName, firstName),
    ]);

    if (!fromAcc || !toAcc)
      return new Response(JSON.stringify({ error: "Contas não encontradas" }), { status: 400, headers: corsHeaders });

    const [catExpenseId, catIncomeId] = await Promise.all([
      resolveCategory(supabase, householdId, "expense", "Transferência"),
      resolveCategory(supabase, householdId, "income", "Transferência"),
    ]);

    const linkedId = crypto.randomUUID();
    const { error } = await supabase.from("transactions").insert([
      {
        amount: Math.abs(Number(amount)),
        description: description || `Transf. para ${toAcc.name}`,
        date: transactionDate,
        category_id: catExpenseId,
        household_id: householdId,
        created_by_profile_id: userId,
        payment_method_id: fromAcc.id,
        payment_method_type: fromAcc.type,
        is_paid: true,
        is_transfer: true,
        linked_transfer_id: linkedId,
      },
      {
        amount: Math.abs(Number(amount)),
        description: description || `Transf. de ${fromAcc.name}`,
        date: transactionDate,
        category_id: catIncomeId,
        household_id: householdId,
        created_by_profile_id: userId,
        payment_method_id: toAcc.id,
        payment_method_type: toAcc.type,
        is_paid: true,
        is_transfer: true,
        linked_transfer_id: linkedId,
      },
    ]);

    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
    return new Response(JSON.stringify({ success: true, isTransfer: true, message: `Transferido R$ ${amount}` }), {
      status: 200,
      headers: corsHeaders,
    });
  }

  // --- PREPARAÇÃO PADRÃO ---
  const [account, categoryId] = await Promise.all([
    findAccount(supabase, householdId, accountName || "Carteira", firstName),
    resolveCategory(supabase, householdId, type, categoryName || "Outros"),
  ]);

  if (!account)
    return new Response(JSON.stringify({ error: "Nenhuma conta encontrada" }), { status: 400, headers: corsHeaders });

  const parsedInstallments = installment_total ? parseInt(installment_total) : null;
  const descSlug = description ? normalizeText(description) : "";

  // --- MODO RECORRÊNCIA (Max 6 meses) ---
  if (descSlug.includes("recorrencia") || descSlug.includes("todo mes") || descSlug.includes("fixa")) {
    const cleanDesc = description
      .replace(/recorr[eê]ncia/gi, "")
      .replace(/todo m[eê]s/gi, "")
      .replace(/todo dia/gi, "")
      .replace(/fixa/gi, "")
      .replace(/^\s*[-:]\s*/, "")
      .trim();

    const startDate = new Date(transactionDate);
    const dayOfMonth = startDate.getDate();

    // 1. Cria a Regra
    const { data: recRule, error: recError } = await supabase
      .from("recurring_transactions")
      .insert({
        name: cleanDesc,
        amount: Math.abs(Number(amount)),
        category_id: categoryId,
        household_id: householdId,
        frequency: "monthly",
        type: type,
        is_active: true,
        start_date: transactionDate,
        day_of_month: dayOfMonth,
        created_by: userId,
        year: startDate.getFullYear(),
        payment_method_id: account.id,
        payment_method_type: account.type,
      })
      .select("id")
      .single();

    if (recError)
      return new Response(JSON.stringify({ error: "Erro regra: " + recError.message }), {
        status: 500,
        headers: corsHeaders,
      });

    // 2. Gera Instâncias
    const transactions = [];
    for (let i = 0; i < 6; i++) {
      const targetDate = new Date(startDate.getFullYear(), startDate.getMonth() + i, dayOfMonth);
      if (targetDate.getDate() !== dayOfMonth) targetDate.setDate(0); // Ajuste mês curto

      transactions.push({
        amount: Math.abs(Number(amount)),
        description: cleanDesc,
        date: targetDate.toISOString().split("T")[0],
        category_id: categoryId,
        household_id: householdId,
        created_by_profile_id: userId,
        payment_method_id: account.id,
        payment_method_type: account.type,
        is_paid: false,
        recurring_transaction_id: recRule.id,
      });
    }

    const { error: batchError } = await supabase.from("transactions").insert(transactions);
    if (batchError)
      return new Response(JSON.stringify({ error: batchError.message }), { status: 500, headers: corsHeaders });

    return new Response(
      JSON.stringify({ success: true, message: `Recorrência criada: ${cleanDesc}`, recurring: true }),
      { status: 200, headers: corsHeaders },
    );
  }

  // --- MODO PARCELAMENTO ---
  if (parsedInstallments && parsedInstallments > 1) {
    const groupId = crypto.randomUUID();
    const transactions = [];
    const baseDate = new Date(transactionDate);
    const isCard = account.type === "credit_card";

    // Telegram envia o valor TOTAL da compra; dividimos pelas parcelas (server-side, à prova de prompt).
    // Arredondamos a 2 casas e ajustamos a última parcela com a diferença para evitar perda de centavos.
    const totalAmount = Math.abs(Number(amount));
    const baseInstallment = Math.round((totalAmount / parsedInstallments) * 100) / 100;
    const sumWithoutLast = Math.round(baseInstallment * (parsedInstallments - 1) * 100) / 100;
    const lastInstallment = Math.round((totalAmount - sumWithoutLast) * 100) / 100;

    for (let i = 0; i < parsedInstallments; i++) {
      const iDate = new Date(baseDate);
      iDate.setMonth(iDate.getMonth() + i);

      const installmentAmount = i === parsedInstallments - 1 ? lastInstallment : baseInstallment;

      transactions.push({
        amount: installmentAmount,
        description,
        date: iDate.toISOString(),
        category_id: categoryId,
        household_id: householdId,
        created_by_profile_id: userId,
        payment_method_id: account.id,
        payment_method_type: account.type,
        installment_number: i + 1,
        installment_total: parsedInstallments,
        installment_group_id: groupId,
        // Credit card installments stay unpaid until the consolidated invoice is paid
        // (so the available card limit reflects current debt).
        is_paid: isCard ? false : (i === 0 ? is_paid !== false : false),
      });
    }

    const { data: created, error } = await supabase
      .from("transactions")
      .insert(transactions)
      .select("id, invoice_date");
    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });

    return new Response(
      JSON.stringify({
        success: true,
        transactionIds: created.map((t: any) => t.id),
        installments: parsedInstallments,
        invoiceDates: isCard ? created.map((t: any) => t.invoice_date) : undefined,
      }),
      { status: 200, headers: corsHeaders },
    );
  }

  // --- CRIAÇÃO SIMPLES (ZERO LEITURA DE DUPLICIDADE) ---
  const isCardSimple = account.type === "credit_card";
  const { data: transaction, error } = await supabase
    .from("transactions")
    .insert({
      amount: Math.abs(Number(amount)),
      description,
      date: transactionDate,
      category_id: categoryId,
      household_id: householdId,
      created_by_profile_id: userId,
      payment_method_id: account.id,
      payment_method_type: account.type,
      // Credit card purchases stay unpaid until the consolidated invoice is paid.
      is_paid: isCardSimple ? false : (is_paid !== false),
    })
    .select("id, invoice_date")
    .single();

  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });

  return new Response(
    JSON.stringify({
      success: true,
      transactionId: transaction.id,
      account: account.name,
      matched: false,
      invoiceDate: isCardSimple ? transaction.invoice_date : undefined,
    }),
    { status: 200, headers: corsHeaders },
  );
}

// =================================================================================
// 💰 MARK PAID (BUSCA INTELIGENTE POR PALAVRA-CHAVE)
// =================================================================================
async function handleMarkPaid(supabase: any, body: any) {
  const { telegramChatId, description, amount, paidAmount, accountName } = body;

  if (!telegramChatId)
    return new Response(JSON.stringify({ error: "Missing telegramChatId" }), { status: 400, headers: corsHeaders });
  if (!description && !amount)
    return new Response(JSON.stringify({ error: "Informe qual conta pagar" }), { status: 400, headers: corsHeaders });

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, household_id, first_name")
    .eq("telegram_chat_id", telegramChatId)
    .maybeSingle();

  if (!profile?.household_id)
    return new Response(JSON.stringify({ error: "Usuário não encontrado" }), { status: 404, headers: corsHeaders });

  const { household_id: householdId, first_name: firstName } = profile;

  // Busca pendências estendida (60 dias atrás para pegar atrasadas)
  const pastLimit = new Date();
  pastLimit.setDate(pastLimit.getDate() - 60);

  const { data: pendings, error: pendingError } = await supabase
    .from("transactions")
    .select("id, description, amount, date, payment_method_type")
    .eq("household_id", householdId)
    .eq("is_paid", false)
    .gte("date", pastLimit.toISOString().split("T")[0])
    .order("date", { ascending: true }) // Mais antigas primeiro
    .limit(50);

  if (pendingError)
    return new Response(JSON.stringify({ error: pendingError.message }), { status: 500, headers: corsHeaders });

  const eligiblePendings = (pendings || []).filter((p: any) => p.payment_method_type !== "credit_card");

  if (eligiblePendings.length === 0) {
    return new Response(JSON.stringify({ success: false, message: "Nenhuma conta pendente recente encontrada." }), {
      status: 200,
      headers: corsHeaders,
    });
  }

  // --- LÓGICA DE MATCH (PALAVRA-CHAVE) ---
  const inputDesc = description ? normalizeText(description) : "";
  const inputAmount = amount ? Number(amount) : null;
  let match = null;

  // 1. Filtra candidatos pela palavra-chave (Ex: "Luz" encontra "Conta de Luz Cemig")
  let candidates = eligiblePendings;
  if (inputDesc) {
    candidates = eligiblePendings.filter((p: any) => p.description && normalizeText(p.description).includes(inputDesc));
  }

  // 2. Se temos candidatos filtrados:
  if (candidates.length === 1) {
    match = candidates[0]; // Match perfeito (só tem um)
  } else if (candidates.length > 1 && inputAmount) {
    // Desempate por valor (tolerância de R$ 0,05)
    match = candidates.find((p: any) => Math.abs(p.amount - inputAmount) < 0.05);
  } else if (candidates.length > 1) {
    // Tem vários (ex: 2 contas de "Internet"), mas usuário não falou valor. Pega a mais antiga.
    match = candidates[0];
  }

  // 3. Se não achou por nome, mas o usuário mandou valor EXATO, tenta achar pelo valor em toda a lista
  if (!match && inputAmount && !inputDesc) {
    match = eligiblePendings.find((p: any) => Math.abs(p.amount - inputAmount) < 0.01);
  }

  // Se falhou
  if (!match) {
    // Mostra as opções filtradas (se houver) ou as primeiras da lista geral
    const displayList = candidates.length > 0 ? candidates : eligiblePendings.slice(0, 5);
    const msgList = displayList
      .map((p: any) => `🆔 ${p.id} | ${p.description}: R$ ${Number(p.amount).toFixed(2)}`)
      .join("\n");

    return new Response(
      JSON.stringify({
        success: false,
        message:
          candidates.length > 1
            ? `Encontrei ${candidates.length} contas de '${description}'. Qual o valor?`
            : `Não encontrei '${description || amount}'. Pendentes:\n${msgList}`,
      }),
      { status: 200, headers: corsHeaders },
    );
  }

  // --- EXECUTA O PAGAMENTO ---
  let account = null;
  if (accountName) {
    account = await findAccount(supabase, householdId, accountName, firstName);
  }

  const updateData: any = {
    is_paid: true,
    updated_at: new Date().toISOString(),
  };

  // Se informou 'paidAmount' (valor real pago), usa ele. Senão, mantém original.
  const finalAmount = paidAmount ?? inputAmount;
  if (finalAmount && Math.abs(match.amount - finalAmount) > 0.01) {
    updateData.amount = Math.abs(Number(finalAmount));
  }

  if (account) {
    updateData.payment_method_id = account.id;
    updateData.payment_method_type = account.type;
  }

  const { error: updateError } = await supabase.from("transactions").update(updateData).eq("id", match.id);

  if (updateError)
    return new Response(JSON.stringify({ error: updateError.message }), { status: 500, headers: corsHeaders });

  return new Response(
    JSON.stringify({
      success: true,
      transactionId: match.id,
      message: `✅ Pago: ${match.description}\nValor: R$ ${Number(updateData.amount || match.amount).toFixed(2)}`,
    }),
    { status: 200, headers: corsHeaders },
  );
}
