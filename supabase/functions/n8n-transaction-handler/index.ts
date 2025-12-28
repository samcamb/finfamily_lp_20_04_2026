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

    return new Response(JSON.stringify({ error: "Invalid action" }), { status: 400, headers: corsHeaders });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: "Internal server error", details: errorMessage }), {
      status: 500,
      headers: corsHeaders,
    });
  }
});

// --- HELPER: ENCONTRAR CONTA ---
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

// --- HELPER: RESOLVER CATEGORIA ---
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

// --- FUNÇÃO PRINCIPAL ---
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

  if (!telegramChatId || amount === undefined || !type) {
    return new Response(JSON.stringify({ error: "Missing required fields" }), { status: 400, headers: corsHeaders });
  }

  // 1. Identificar Usuário
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, household_id, first_name")
    .eq("telegram_chat_id", telegramChatId)
    .maybeSingle();
  if (!profile?.household_id)
    return new Response(JSON.stringify({ error: "User/Household not found" }), { status: 404, headers: corsHeaders });

  const { id: userId, household_id: householdId, first_name: firstName } = profile;
  const transactionDate = date ? new Date(date).toISOString() : new Date().toISOString();

  // =================================================================================
  // 🔄 MODO TRANSFERÊNCIA
  // =================================================================================
  if (type === "transfer" && toAccountName) {
    const fromAcc = await findAccount(supabase, householdId, accountName, userId, firstName);
    const toAcc = await findAccount(supabase, householdId, toAccountName, userId, firstName);

    if (!fromAcc || !toAcc) {
      return new Response(JSON.stringify({ error: `Contas não encontradas` }), { status: 400, headers: corsHeaders });
    }

    const catExpenseId = await resolveCategory(supabase, householdId, "expense", "Transferência");
    const catIncomeId = await resolveCategory(supabase, householdId, "income", "Transferência");
    const linkedTransferId = crypto.randomUUID();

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
        linked_transfer_id: linkedTransferId,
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
        linked_transfer_id: linkedTransferId,
      },
    ]);

    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
    return new Response(JSON.stringify({ success: true, isTransfer: true, message: `Transferido ${amount}` }), {
      status: 200,
      headers: corsHeaders,
    });
  }

  // =================================================================================
  // 📝 MODO NORMAL
  // =================================================================================
  // 🛡️ TRAVA DE SEGURANÇA 1: Identificar a Conta de Pagamento (Itaú, Nubank, etc)
  let account = await findAccount(supabase, householdId, accountName || "Carteira", userId, firstName);

  // Fallback de conta (Cria Carteira se não existir)
  if (!account) {
    const { data: defaultWallet } = await supabase
      .from("wallets")
      .select("id, name")
      .eq("household_id", householdId)
      .limit(1)
      .maybeSingle();
    if (defaultWallet) {
      account = { id: defaultWallet.id, name: defaultWallet.name, type: "wallet" };
    } else {
      const { data: newWa } = await supabase
        .from("wallets")
        .insert({ name: "Carteira Principal", balance: 0, household_id: householdId })
        .select("id, name")
        .single();
      if (newWa) account = { id: newWa.id, name: newWa.name, type: "wallet" };
    }
  }
  if (!account)
    return new Response(JSON.stringify({ error: "Falha crítica: Nenhuma conta encontrada." }), {
      status: 500,
      headers: corsHeaders,
    });

  // Resolve a Categoria Padrão (será sobrescrita se achar recorrencia)
  let categoryId = await resolveCategory(supabase, householdId, type, categoryName || "Outros");

  // =================================================================================
  // 🕵️‍♂️ SMART MATCH SUPERIOR (Busca em Pendentes E Recorrentes)
  // =================================================================================
  const parsedInstallments = installment_total ? parseInt(installment_total) : null;
  let matchMessage = null;
  let foundRecurrence = false;

  // Só roda se for Despesa Paga e NÃO for parcelamento novo
  if (type === "expense" && is_paid === true && !parsedInstallments) {
    // 1. Busca por CONTA PENDENTE (Instância já gerada) - Prioridade Máxima
    // Tenta Valor Exato primeiro
    let { data: pendingMatch } = await supabase
      .from("transactions")
      .select("id, description, amount, date")
      .eq("household_id", householdId)
      .eq("is_paid", false)
      .gte("amount", Math.abs(Number(amount)) - 0.5)
      .lte("amount", Math.abs(Number(amount)) + 0.5)
      .order("date", { ascending: true })
      .limit(1)
      .maybeSingle();

    // Se não achou por valor, tenta por DESCRIÇÃO (ex: "Luz") no mês atual
    if (!pendingMatch && description && description.length > 3) {
      const searchKey = description.split(" ")[0]; // Pega a primeira palavra
      const { data: descMatch } = await supabase
        .from("transactions")
        .select("id, description, amount, date")
        .eq("household_id", householdId)
        .eq("is_paid", false)
        .ilike("description", `%${searchKey}%`)
        .gte("date", new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString())
        .order("date", { ascending: true })
        .limit(1)
        .maybeSingle();
      if (descMatch) pendingMatch = descMatch;
    }

    // ACHOU PENDENTE? ATUALIZA E PARA.
    if (pendingMatch) {
      const { error: updateError } = await supabase
        .from("transactions")
        .update({
          is_paid: true,
          amount: Math.abs(Number(amount)), // Atualiza valor real
          payment_method_id: account.id,
          payment_method_type: account.type,
          date: transactionDate,
          updated_at: new Date().toISOString(),
        })
        .eq("id", pendingMatch.id);

      if (!updateError) {
        return new Response(
          JSON.stringify({
            success: true,
            transactionId: pendingMatch.id,
            message: `Conta '${pendingMatch.description}' de R$ ${pendingMatch.amount} localizada e paga com R$ ${amount}! ✅`,
            matched: true,
            category: { name: categoryName },
            account: { name: account.name },
          }),
          { status: 200, headers: corsHeaders },
        );
      }
    }

    // 2. BUSCA POR REGRA DE RECORRÊNCIA (Se não achou pendente)
    // Isso resolve o caso "Tenho conta recorrente lançada mas não gerou boleto ainda"
    if (!pendingMatch && description && description.length > 3) {
      const searchKey = description.split(" ")[0];
      // Busca na tabela de REGRAS
      const { data: recurringRule } = await supabase
        .from("recurring_transactions")
        .select("id, name, category_id")
        .eq("household_id", householdId)
        .ilike("name", `%${searchKey}%`)
        .limit(1)
        .maybeSingle();

      if (recurringRule) {
        // Bingo! Achamos a regra. Vamos usar a categoria dela e avisar o usuário.
        foundRecurrence = true;
        matchMessage = `Recorrência '${recurringRule.name}' detectada e registrada! 🔄`;
        if (recurringRule.category_id) categoryId = recurringRule.category_id;
        // Nota: Não damos "update" na regra, pois a regra é fixa. Apenas criamos a transação vinculada.
      }
    }
  }

  // =================================================================================
  // CRIAÇÃO (Se não achou pendente para atualizar, cria nova)
  // =================================================================================

  // Caso Parcelado
  if (parsedInstallments && parsedInstallments > 1) {
    const installmentGroupId = crypto.randomUUID();
    const transactions = [];
    const baseDate = new Date(transactionDate);
    for (let i = 0; i < parsedInstallments; i++) {
      const installmentDate = new Date(baseDate);
      installmentDate.setMonth(installmentDate.getMonth() + i);
      transactions.push({
        amount: Math.abs(Number(amount)),
        description: description || null,
        date: installmentDate.toISOString().split("T")[0],
        category_id: categoryId,
        household_id: householdId,
        created_by_profile_id: userId,
        payment_method_id: account.id,
        payment_method_type: account.type,
        installment_number: i + 1,
        installment_total: parsedInstallments,
        installment_group_id: installmentGroupId,
        is_paid: i === 0 ? is_paid !== false : false,
        receipt_url: receipt_url || null,
      });
    }
    const { data: createdTransactions, error } = await supabase.from("transactions").insert(transactions).select("id");
    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
    return new Response(
      JSON.stringify({
        success: true,
        transactionIds: createdTransactions.map((t: any) => t.id),
        installments: parsedInstallments,
      }),
      { status: 200, headers: corsHeaders },
    );
  }

  // Transação Única (Criada agora, mas pode ter vindo de uma recorrência achada)
  const { data: transaction, error } = await supabase
    .from("transactions")
    .insert({
      amount: Math.abs(Number(amount)),
      description: description || null,
      date: transactionDate,
      category_id: categoryId,
      household_id: householdId,
      created_by_profile_id: userId,
      payment_method_id: account.id,
      payment_method_type: account.type,
      is_paid: is_paid !== false,
      receipt_url: receipt_url || null,
    })
    .select("id")
    .single();

  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });

  return new Response(
    JSON.stringify({
      success: true,
      transactionId: transaction.id,
      message: matchMessage || null, // Manda a mensagem se achou recorrencia
      category: { name: categoryName },
      account: { name: account.name },
      matched: foundRecurrence,
    }),
    { status: 200, headers: corsHeaders },
  );
}
