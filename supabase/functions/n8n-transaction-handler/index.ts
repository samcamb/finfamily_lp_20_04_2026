import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Helper: Normaliza texto UMA VEZ (evita reprocessamento)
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

    // Early validation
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

// OTIMIZAÇÃO: Busca paralela em todas as tabelas de uma vez
async function findAccount(supabase: any, householdId: string, searchName: string, firstName: string) {
  const searchLower = searchName.toLowerCase();
  
  // Executa TODAS as buscas em paralelo (não sequencial)
  const [cardsResult, banksResult, walletsResult] = await Promise.all([
    supabase.from("credit_cards").select("id, name").eq("household_id", householdId).limit(10),
    supabase.from("bank_accounts").select("id, name").eq("household_id", householdId).limit(10),
    supabase.from("wallets").select("id, name").eq("household_id", householdId).limit(10),
  ]);

  // Processa resultados localmente (sem mais queries)
  const allAccounts = [
    ...(cardsResult.data || []).map((a: any) => ({ ...a, type: "credit_card" })),
    ...(banksResult.data || []).map((a: any) => ({ ...a, type: "bank_account" })),
    ...(walletsResult.data || []).map((a: any) => ({ ...a, type: "wallet" })),
  ];

  // Busca por nome
  const nameMatch = allAccounts.find((a) => a.name.toLowerCase().includes(searchLower));
  if (nameMatch) return nameMatch;

  // Busca por primeiro nome do usuário
  const firstNameLower = firstName.toLowerCase();
  const ownerMatch = allAccounts.find((a) => a.name.toLowerCase().includes(firstNameLower));
  if (ownerMatch) return ownerMatch;

  // Retorna primeiro disponível
  return allAccounts.length > 0 ? allAccounts[0] : null;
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
  if (!telegramChatId) {
    return new Response(JSON.stringify({ error: "Missing telegramChatId" }), { status: 400, headers: corsHeaders });
  }
  
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, first_name, household_id")
    .eq("telegram_chat_id", telegramChatId)
    .maybeSingle();
  
  if (!profile) {
    return new Response(JSON.stringify({ error: "User not found" }), { status: 404, headers: corsHeaders });
  }
  
  return new Response(
    JSON.stringify({ userId: profile.id, householdId: profile.household_id, firstName: profile.first_name }),
    { status: 200, headers: corsHeaders },
  );
}

// =================================================================================
// 📝 CREATE TRANSACTION (OTIMIZADO)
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

  // Early validation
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

  // =================================================================================
  // 🔄 MODO TRANSFERÊNCIA
  // =================================================================================
  if (type === "transfer" && toAccountName) {
    // Busca paralela das duas contas
    const [fromAcc, toAcc] = await Promise.all([
      findAccount(supabase, householdId, accountName || "Carteira", firstName),
      findAccount(supabase, householdId, toAccountName, firstName),
    ]);

    if (!fromAcc || !toAcc) {
      return new Response(JSON.stringify({ error: "Contas não encontradas" }), { status: 400, headers: corsHeaders });
    }

    // Busca paralela das categorias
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

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
    }

    return new Response(
      JSON.stringify({ success: true, isTransfer: true, message: `Transferido R$ ${amount}` }),
      { status: 200, headers: corsHeaders },
    );
  }

  // =================================================================================
  // 📦 PREPARAÇÃO PADRÃO (OTIMIZADO COM BUSCA PARALELA)
  // =================================================================================
  const [account, categoryId] = await Promise.all([
    findAccount(supabase, householdId, accountName || "Carteira", firstName),
    resolveCategory(supabase, householdId, type, categoryName || "Outros"),
  ]);

  if (!account) {
    return new Response(JSON.stringify({ error: "Nenhuma conta encontrada" }), { status: 400, headers: corsHeaders });
  }

  const parsedInstallments = installment_total ? parseInt(installment_total) : null;
  const descSlug = description ? normalizeText(description) : "";

  // =================================================================================
  // 🔄 MODO RECORRÊNCIA (OTIMIZADO: MAX 6 MESES)
  // =================================================================================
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
    const currentYear = startDate.getFullYear();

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
        year: currentYear,
        payment_method_id: account.id,
        payment_method_type: account.type,
      })
      .select("id")
      .single();

    if (recError) {
      console.error("Erro criar regra:", recError);
      return new Response(JSON.stringify({ error: "Erro ao criar regra: " + recError.message }), {
        status: 500,
        headers: corsHeaders,
      });
    }

    // 2. Gera Instâncias (LIMITADO A 6 MESES para evitar timeout)
    const transactions = [];
    const maxMonths = 6;

    for (let i = 0; i < maxMonths; i++) {
      const targetDate = new Date(startDate.getFullYear(), startDate.getMonth() + i, dayOfMonth);
      
      // Ajuste para meses com menos dias
      if (targetDate.getDate() !== dayOfMonth) {
        targetDate.setDate(0);
      }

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

    if (transactions.length > 0) {
      const { error: batchError } = await supabase.from("transactions").insert(transactions);
      if (batchError) {
        console.error("Erro batch insert:", batchError);
        return new Response(JSON.stringify({ error: "Erro ao criar transações: " + batchError.message }), {
          status: 500,
          headers: corsHeaders,
        });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `Recorrência Criada! "${cleanDesc}" - ${transactions.length} lançamentos.`,
        recurring: true,
        transactionsCreated: transactions.length,
      }),
      { status: 200, headers: corsHeaders },
    );
  }

  // =================================================================================
  // 🕵️ MODO SMART MATCH (Baixa automática - OTIMIZADO)
  // =================================================================================
  if (type === "expense" && is_paid === true && !parsedInstallments) {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const { data: pendings } = await supabase
      .from("transactions")
      .select("id, description, amount")
      .eq("household_id", householdId)
      .eq("is_paid", false)
      .gte("date", thirtyDaysAgo.toISOString().split("T")[0])
      .limit(20);

    if (pendings && pendings.length > 0) {
      const inputAmount = Math.abs(Number(amount));
      const inputDesc = descSlug;

      // Match por valor exato
      let match = pendings.find((p: any) => Math.abs(p.amount - inputAmount) < 0.5);

      // Match por descrição
      if (!match && inputDesc.length > 2) {
        match = pendings.find((p: any) => {
          if (!p.description) return false;
          const pDesc = normalizeText(p.description);
          return pDesc.includes(inputDesc) || inputDesc.includes(pDesc);
        });
      }

      if (match) {
        const { error } = await supabase
          .from("transactions")
          .update({
            is_paid: true,
            amount: inputAmount,
            payment_method_id: account.id,
            payment_method_type: account.type,
            date: transactionDate,
            updated_at: new Date().toISOString(),
          })
          .eq("id", match.id);

        if (!error) {
          return new Response(
            JSON.stringify({
              success: true,
              transactionId: match.id,
              message: `Conta "${match.description}" paga!`,
              matched: true,
            }),
            { status: 200, headers: corsHeaders },
          );
        }
      }
    }
  }

  // =================================================================================
  // 💳 MODO PARCELAMENTO
  // =================================================================================
  if (parsedInstallments && parsedInstallments > 1) {
    const groupId = crypto.randomUUID();
    const transactions = [];
    const baseDate = new Date(transactionDate);

    for (let i = 0; i < parsedInstallments; i++) {
      const iDate = new Date(baseDate);
      iDate.setMonth(iDate.getMonth() + i);
      
      transactions.push({
        amount: Math.abs(Number(amount)),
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
        is_paid: i === 0 ? is_paid !== false : false,
      });
    }

    const { data: created, error } = await supabase.from("transactions").insert(transactions).select("id");
    
    if (error) {
      return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
    }

    return new Response(
      JSON.stringify({
        success: true,
        transactionIds: created.map((t: any) => t.id),
        installments: parsedInstallments,
      }),
      { status: 200, headers: corsHeaders },
    );
  }

  // =================================================================================
  // ✅ CRIAÇÃO SIMPLES
  // =================================================================================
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
      is_paid: is_paid !== false,
    })
    .select("id")
    .single();

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
  }

  return new Response(
    JSON.stringify({
      success: true,
      transactionId: transaction.id,
      account: account.name,
      matched: false,
    }),
    { status: 200, headers: corsHeaders },
  );
}

// =================================================================================
// 💰 MARK PAID (OTIMIZADO)
// =================================================================================
async function handleMarkPaid(supabase: any, body: any) {
  const { telegramChatId, description, amount, paidAmount, accountName } = body;

  // Early validation
  if (!telegramChatId) {
    return new Response(JSON.stringify({ error: "Missing telegramChatId" }), { status: 400, headers: corsHeaders });
  }

  if (!description && !amount) {
    return new Response(JSON.stringify({ error: "Informe descrição ou valor" }), { status: 400, headers: corsHeaders });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, household_id, first_name")
    .eq("telegram_chat_id", telegramChatId)
    .maybeSingle();

  if (!profile?.household_id) {
    return new Response(JSON.stringify({ error: "Usuário não encontrado" }), { status: 404, headers: corsHeaders });
  }

  const { household_id: householdId, first_name: firstName, id: userId } = profile;

  // Busca pendentes (LIMITADO: últimos 30 dias, max 20 registros)
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const { data: pendings, error: pendingError } = await supabase
    .from("transactions")
    .select("id, description, amount, date, payment_method_type")
    .eq("household_id", householdId)
    .eq("is_paid", false)
    .gte("date", thirtyDaysAgo.toISOString().split("T")[0])
    .order("date", { ascending: true })
    .limit(20);

  if (pendingError) {
    return new Response(JSON.stringify({ error: pendingError.message }), { status: 500, headers: corsHeaders });
  }

  if (!pendings || pendings.length === 0) {
    return new Response(
      JSON.stringify({ success: false, message: "Nenhuma conta pendente encontrada" }),
      { status: 200, headers: corsHeaders },
    );
  }

  // Filtra cartões de crédito
  const eligiblePendings = pendings.filter((p: any) => p.payment_method_type !== "credit_card");

  if (eligiblePendings.length === 0) {
    return new Response(
      JSON.stringify({ success: false, message: "Contas pendentes são de cartão. Pague via fatura." }),
      { status: 200, headers: corsHeaders },
    );
  }

  // Smart match (processamento local, sem queries extras)
  const inputDesc = description ? normalizeText(description) : "";
  const inputAmount = amount ? Number(amount) : null;

  let match = null;

  // Priority 1: Valor exato
  if (inputAmount) {
    match = eligiblePendings.find((p: any) => Math.abs(p.amount - inputAmount) < 0.01);
  }

  // Priority 2: Valor próximo (10%)
  if (!match && inputAmount) {
    match = eligiblePendings.find((p: any) => Math.abs(p.amount - inputAmount) <= p.amount * 0.1);
  }

  // Priority 3: Descrição
  if (!match && inputDesc.length > 2) {
    match = eligiblePendings.find((p: any) => {
      if (!p.description) return false;
      const pDesc = normalizeText(p.description);
      return pDesc.includes(inputDesc) || inputDesc.includes(pDesc);
    });
  }

  if (!match) {
    const pendingList = eligiblePendings
      .slice(0, 5)
      .map((p: any) => `- ${p.description || "Sem descrição"}: R$ ${Number(p.amount).toFixed(2)}`)
      .join("\n");

    return new Response(
      JSON.stringify({ success: false, message: `Não encontrada. Pendentes:\n${pendingList}` }),
      { status: 200, headers: corsHeaders },
    );
  }

  // Busca conta apenas se necessário
  let account = null;
  if (accountName) {
    account = await findAccount(supabase, householdId, accountName, firstName);
  }

  const updateData: any = {
    is_paid: true,
    updated_at: new Date().toISOString(),
  };

  const finalAmount = paidAmount ?? inputAmount;
  if (finalAmount && Math.abs(match.amount - finalAmount) > 0.01) {
    updateData.amount = Math.abs(Number(finalAmount));
  }

  if (account) {
    updateData.payment_method_id = account.id;
    updateData.payment_method_type = account.type;
  }

  const { error: updateError } = await supabase.from("transactions").update(updateData).eq("id", match.id);

  if (updateError) {
    return new Response(JSON.stringify({ error: updateError.message }), { status: 500, headers: corsHeaders });
  }

  return new Response(
    JSON.stringify({
      success: true,
      transactionId: match.id,
      message: `Conta paga! ${match.description || "Transação"} - R$ ${(updateData.amount || match.amount).toFixed(2)}`,
    }),
    { status: 200, headers: corsHeaders },
  );
}
