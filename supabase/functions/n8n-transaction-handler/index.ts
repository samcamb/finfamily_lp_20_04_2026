import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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
    return new Response(JSON.stringify({ error: "Internal server error", details: errorMessage }), {
      status: 500,
      headers: corsHeaders,
    });
  }
});

// --- HELPERS ---
async function findAccount(supabase: any, householdId: string, searchName: string, userId: string, firstName: string) {
  const tables = ["credit_cards", "bank_accounts", "wallets"];
  const types = ["credit_card", "bank_account", "wallet"];
  for (let i = 0; i < tables.length; i++) {
    const { data } = await supabase
      .from(tables[i])
      .select("id, name")
      .eq("household_id", householdId)
      .ilike("name", `%${searchName}%`);
    if (data && data.length > 0) {
      const ownerMatch = data.find((acc: any) => acc.name.toLowerCase().includes(firstName.toLowerCase()));
      return {
        id: ownerMatch ? ownerMatch.id : data[0].id,
        name: ownerMatch ? ownerMatch.name : data[0].name,
        type: types[i],
      };
    }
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
    .insert({ name: name, type, household_id: householdId, icon: "arrow-right-left" })
    .select("id")
    .single();
  return newCat?.id;
}

// --- HANDLERS ---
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
    receipt_url,
    installment_total,
    toAccountName,
  } = body;

  if (!telegramChatId || amount === undefined || !type)
    return new Response(JSON.stringify({ error: "Missing required fields" }), { status: 400, headers: corsHeaders });

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, household_id, first_name")
    .eq("telegram_chat_id", telegramChatId)
    .maybeSingle();
  if (!profile?.household_id)
    return new Response(JSON.stringify({ error: "User/Household not found" }), { status: 404, headers: corsHeaders });

  const { id: userId, household_id: householdId, first_name: firstName } = profile;
  const transactionDate = date ? new Date(date).toISOString() : new Date().toISOString();

  // MODO TRANSFERÊNCIA
  if (type === "transfer" && toAccountName) {
    const fromAcc = await findAccount(supabase, householdId, accountName, userId, firstName);
    const toAcc = await findAccount(supabase, householdId, toAccountName, userId, firstName);
    if (!fromAcc || !toAcc)
      return new Response(JSON.stringify({ error: `Contas não encontradas` }), { status: 400, headers: corsHeaders });

    const catExpenseId = await resolveCategory(supabase, householdId, "expense", "Transferência");
    const catIncomeId = await resolveCategory(supabase, householdId, "income", "Transferência");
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
    return new Response(JSON.stringify({ success: true, isTransfer: true, message: `Transferido ${amount}` }), {
      status: 200,
      headers: corsHeaders,
    });
  }

  // PREPARAÇÃO PADRÃO
  let account = await findAccount(supabase, householdId, accountName || "Carteira", userId, firstName);
  if (!account) {
    const { data: defaultWallet } = await supabase
      .from("wallets")
      .select("id, name")
      .eq("household_id", householdId)
      .limit(1)
      .maybeSingle();
    account = defaultWallet ? { id: defaultWallet.id, name: defaultWallet.name, type: "wallet" } : null;
  }
  if (!account)
    return new Response(JSON.stringify({ error: "Nenhuma conta encontrada." }), { status: 500, headers: corsHeaders });
  let categoryId = await resolveCategory(supabase, householdId, type, categoryName || "Outros");
  const parsedInstallments = installment_total ? parseInt(installment_total) : null;

  // =================================================================================
  // 🔄 MODO CRIAÇÃO DE RECORRÊNCIA (Blindado contra Acentos)
  // =================================================================================

  // Normaliza: "RECORRÊNCIA" -> "recorrencia"
  const descSlug = description
    ? description
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
    : "";

  if (descSlug.includes("recorrencia") || descSlug.includes("todo mes") || descSlug.includes("fixa")) {
    // Limpa a descrição visualmente
    const cleanDesc = description
      .replace(/RECORRENCIA/gi, "")
      .replace(/recorrencia/gi, "")
      .replace(/recorrência/gi, "")
      .replace(/todo mês/gi, "")
      .replace(/todo dia/gi, "")
      .replace(/fixa/gi, "")
      .replace(/^\s*-\s*/, "") // Remove traço inicial se sobrar
      .trim();

    // 1. Cria a Regra (Carimbo)
    const { data: recRule, error: recError } = await supabase
      .from("recurring_transactions")
      .insert({
        name: cleanDesc,
        amount: Math.abs(Number(amount)),
        category_id: categoryId,
        household_id: householdId,
        frequency: "monthly",
        active: true,
        next_generation_date: transactionDate,
      })
      .select("id")
      .single();

    if (recError)
      return new Response(JSON.stringify({ error: "Erro ao criar regra: " + recError.message }), {
        status: 500,
        headers: corsHeaders,
      });

    // 2. Gera Instâncias de HOJE até DEZEMBRO
    const transactions = [];
    const currentYear = new Date().getFullYear();
    let loopDate = new Date(transactionDate);

    // Garante que o dia do vencimento seja mantido (Ex: todo dia 29)
    const baseDay = loopDate.getDate();

    while (loopDate.getFullYear() === currentYear) {
      transactions.push({
        amount: Math.abs(Number(amount)),
        description: cleanDesc,
        date: loopDate.toISOString(),
        category_id: categoryId,
        household_id: householdId,
        created_by_profile_id: userId,
        payment_method_id: account.id,
        payment_method_type: account.type,
        is_paid: false, // Força Pendente (Amarelo)
        recurring_transaction_id: recRule.id,
      });

      // Avança mês mantendo o dia
      loopDate.setMonth(loopDate.getMonth() + 1);
      // Pequena correção para meses sem dia 31 (pula para último dia)
      if (loopDate.getDate() !== baseDay) loopDate.setDate(0);
    }

    if (transactions.length > 0) {
      const { error: batchError } = await supabase.from("transactions").insert(transactions);
      if (batchError)
        return new Response(JSON.stringify({ error: "Erro lote: " + batchError.message }), {
          status: 500,
          headers: corsHeaders,
        });
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `Recorrência Criada! 🔄\nRegra '${cleanDesc}' salva.\n${transactions.length} contas lançadas até o fim do ano.`,
        recurring: true,
      }),
      { status: 200, headers: corsHeaders },
    );
  }

  // =================================================================================
  // 🕵️‍♂️ MODO SMART MATCH (Baixa de Conta)
  // =================================================================================
  if (type === "expense" && is_paid === true && !parsedInstallments) {
    const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
    const { data: pendings } = await supabase
      .from("transactions")
      .select("id, description, amount, date")
      .eq("household_id", householdId)
      .eq("is_paid", false)
      .gte("date", startOfMonth)
      .order("date", { ascending: true })
      .limit(50);

    let match = null;
    if (pendings) {
      match = pendings.find((p: any) => Math.abs(p.amount - Number(amount)) < 0.5);
      if (!match && description) {
        // Match de texto também "sem acento"
        const inputSlug = description
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "");
        match = pendings.find((p: any) => {
          const pSlug = p.description
            ? p.description
                .toLowerCase()
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
            : "";
          return pSlug.length > 2 && (inputSlug.includes(pSlug) || pSlug.includes(inputSlug));
        });
      }
    }

    if (match) {
      const { error } = await supabase
        .from("transactions")
        .update({
          is_paid: true,
          amount: Math.abs(Number(amount)),
          payment_method_id: account.id,
          payment_method_type: account.type,
          date: transactionDate,
          updated_at: new Date().toISOString(),
        })
        .eq("id", match.id);
      if (!error)
        return new Response(
          JSON.stringify({
            success: true,
            transactionId: match.id,
            message: `Conta '${match.description}' paga! ✅`,
            matched: true,
            category: { name: categoryName },
            account: { name: account.name },
          }),
          { status: 200, headers: corsHeaders },
        );
    }
  }

  // CRIAÇÃO PADRÃO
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
    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
    return new Response(
      JSON.stringify({
        success: true,
        transactionIds: created.map((t: any) => t.id),
        installments: parsedInstallments,
      }),
      { status: 200, headers: corsHeaders },
    );
  }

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

  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
  return new Response(
    JSON.stringify({
      success: true,
      transactionId: transaction.id,
      category: { name: categoryName },
      account: { name: account.name },
      matched: false,
    }),
    { status: 200, headers: corsHeaders },
  );
}

// =================================================================================
// 💰 MARK PAID - Dar baixa em conta pendente
// =================================================================================
// JSON esperado:
// {
//   "action": "mark_paid",
//   "secret": "sua_secret",
//   "telegramChatId": "123456789",
//   "description": "conta de luz",    // opcional - busca por descrição similar
//   "amount": 185.50,                  // opcional - busca por valor próximo
//   "paidAmount": 180.00,              // opcional - valor real pago (se diferente)
//   "accountName": "nubank"            // opcional - conta usada para pagamento
// }
async function handleMarkPaid(supabase: any, body: any) {
  const { telegramChatId, description, amount, paidAmount, accountName } = body;

  if (!telegramChatId) {
    return new Response(JSON.stringify({ error: "Missing telegramChatId" }), { status: 400, headers: corsHeaders });
  }

  if (!description && !amount) {
    return new Response(
      JSON.stringify({ error: "Informe descrição ou valor para encontrar a conta" }),
      { status: 400, headers: corsHeaders }
    );
  }

  // Get user profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, household_id, first_name")
    .eq("telegram_chat_id", telegramChatId)
    .maybeSingle();

  if (!profile?.household_id) {
    return new Response(JSON.stringify({ error: "Usuário não encontrado" }), { status: 404, headers: corsHeaders });
  }

  const { household_id: householdId, first_name: firstName, id: userId } = profile;

  // Find pending transactions
  const today = new Date().toISOString().split('T')[0];
  const { data: pendings, error: pendingError } = await supabase
    .from("transactions")
    .select("id, description, amount, date, payment_method_type")
    .eq("household_id", householdId)
    .eq("is_paid", false)
    .order("date", { ascending: true })
    .limit(100);

  if (pendingError) {
    return new Response(JSON.stringify({ error: pendingError.message }), { status: 500, headers: corsHeaders });
  }

  if (!pendings || pendings.length === 0) {
    return new Response(
      JSON.stringify({ success: false, message: "Nenhuma conta pendente encontrada" }),
      { status: 200, headers: corsHeaders }
    );
  }

  // Filter out credit card transactions (they are paid via invoice)
  const eligiblePendings = pendings.filter((p: any) => p.payment_method_type !== "credit_card");

  if (eligiblePendings.length === 0) {
    return new Response(
      JSON.stringify({ 
        success: false, 
        message: "Contas pendentes são de cartão de crédito. Pague via fatura do cartão." 
      }),
      { status: 200, headers: corsHeaders }
    );
  }

  // Smart match - try to find the best matching transaction
  let match = null;

  // Normalize input description for matching
  const normalizeText = (text: string) =>
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();

  const inputDesc = description ? normalizeText(description) : "";
  const inputAmount = amount ? Number(amount) : null;

  // Priority 1: Exact amount match
  if (inputAmount) {
    match = eligiblePendings.find((p: any) => Math.abs(p.amount - inputAmount) < 0.01);
  }

  // Priority 2: Similar amount (within 10%)
  if (!match && inputAmount) {
    match = eligiblePendings.find((p: any) => {
      const diff = Math.abs(p.amount - inputAmount);
      const tolerance = p.amount * 0.1; // 10% tolerance
      return diff <= tolerance;
    });
  }

  // Priority 3: Description match
  if (!match && inputDesc) {
    match = eligiblePendings.find((p: any) => {
      if (!p.description) return false;
      const pDesc = normalizeText(p.description);
      return pDesc.includes(inputDesc) || inputDesc.includes(pDesc);
    });
  }

  // Priority 4: Partial description + close amount
  if (!match && inputDesc && inputAmount) {
    match = eligiblePendings.find((p: any) => {
      if (!p.description) return false;
      const pDesc = normalizeText(p.description);
      const descMatch = pDesc.includes(inputDesc.slice(0, 4)) || inputDesc.includes(pDesc.slice(0, 4));
      const amountClose = Math.abs(p.amount - inputAmount) <= inputAmount * 0.3; // 30% tolerance
      return descMatch && amountClose;
    });
  }

  if (!match) {
    // Return list of pending transactions to help user
    const pendingList = eligiblePendings.slice(0, 5).map((p: any) => 
      `- ${p.description || 'Sem descrição'}: R$ ${Number(p.amount).toFixed(2)} (${p.date})`
    ).join('\n');
    
    return new Response(
      JSON.stringify({
        success: false,
        message: `Conta não encontrada. Pendentes:\n${pendingList}`,
        pendingCount: eligiblePendings.length,
      }),
      { status: 200, headers: corsHeaders }
    );
  }

  // Find payment account if specified
  let account = null;
  if (accountName) {
    account = await findAccount(supabase, householdId, accountName, userId, firstName);
  }

  // Update the transaction
  const updateData: any = {
    is_paid: true,
    updated_at: new Date().toISOString(),
  };

  // Update amount if different from original (real paid amount)
  const finalAmount = paidAmount ?? inputAmount;
  if (finalAmount && Math.abs(match.amount - finalAmount) > 0.01) {
    updateData.amount = Math.abs(Number(finalAmount));
  }

  // Update payment method if account was found
  if (account) {
    updateData.payment_method_id = account.id;
    updateData.payment_method_type = account.type;
  }

  const { error: updateError } = await supabase
    .from("transactions")
    .update(updateData)
    .eq("id", match.id);

  if (updateError) {
    return new Response(JSON.stringify({ error: updateError.message }), { status: 500, headers: corsHeaders });
  }

  const amountInfo = updateData.amount 
    ? `Valor atualizado: R$ ${Number(updateData.amount).toFixed(2)}` 
    : `Valor: R$ ${Number(match.amount).toFixed(2)}`;

  return new Response(
    JSON.stringify({
      success: true,
      transactionId: match.id,
      message: `✅ Conta paga!\n${match.description || 'Transação'}\n${amountInfo}`,
      originalAmount: match.amount,
      paidAmount: updateData.amount || match.amount,
      account: account?.name || null,
    }),
    { status: 200, headers: corsHeaders }
  );
}
