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

  // 1. MODO TRANSFERÊNCIA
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

  // PREPARAÇÃO COMUM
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
  // 🔄 MODO CRIAÇÃO DE RECORRÊNCIA (Novo!)
  // Gatilho: Se a descrição contiver "Recorrência" ou "Todo mês"
  // =================================================================================
  const descLower = description ? description.toLowerCase() : "";
  if (descLower.includes("recorrência") || descLower.includes("todo mês") || descLower.includes("fixa")) {
    // 1. Criar a "Regra" na tabela recurring_transactions (Para aparecer na aba Recorrências)
    // Remove a palavra "Recorrência" para ficar limpo no banco
    const cleanDesc = description
      .replace(/recorrência/gi, "")
      .replace(/todo mês/gi, "")
      .replace(/fixa/gi, "")
      .trim();

    const { data: recRule, error: recError } = await supabase
      .from("recurring_transactions")
      .insert({
        name: cleanDesc,
        amount: Math.abs(Number(amount)),
        category_id: categoryId,
        household_id: householdId,
        frequency: "monthly", // Assume mensal por padrão
        active: true,
        next_generation_date: transactionDate, // Data base
      })
      .select("id")
      .single();

    if (recError)
      return new Response(JSON.stringify({ error: "Erro ao criar regra: " + recError.message }), {
        status: 500,
        headers: corsHeaders,
      });

    // 2. Gerar as Instâncias (Transações) de AGORA até DEZEMBRO
    const transactions = [];
    const currentYear = new Date().getFullYear();
    let loopDate = new Date(transactionDate);

    // Loop enquanto estiver no mesmo ano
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
        is_paid: false, // Sempre cria pendente para dar baixa depois
        recurring_transaction_id: recRule.id, // VINCULA À REGRA!
      });
      // Avança 1 mês
      loopDate.setMonth(loopDate.getMonth() + 1);
    }

    if (transactions.length > 0) {
      const { error: batchError } = await supabase.from("transactions").insert(transactions);
      if (batchError)
        return new Response(JSON.stringify({ error: "Erro ao gerar lote: " + batchError.message }), {
          status: 500,
          headers: corsHeaders,
        });
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `Recorrência Criada! 🔄\nRegra salva e ${transactions.length} transações geradas até Dezembro.`,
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
      match = pendings.find((p: any) => Math.abs(p.amount - Number(amount)) < 0.5); // Por valor
      if (!match && description) {
        // Por nome
        const inputDesc = description.toLowerCase();
        match = pendings.find((p: any) => {
          const pDesc = p.description ? p.description.toLowerCase() : "";
          return pDesc.length > 2 && (inputDesc.includes(pDesc) || pDesc.includes(inputDesc));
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
            message: `Conta '${match.description}' localizada e paga! ✅`,
            matched: true,
            category: { name: categoryName },
            account: { name: account.name },
          }),
          { status: 200, headers: corsHeaders },
        );
    }
  }

  // =================================================================================
  // CRIAÇÃO PADRÃO (Se não for recorrência nova nem baixa)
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
