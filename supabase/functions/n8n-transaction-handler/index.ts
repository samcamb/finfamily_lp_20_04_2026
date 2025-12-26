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
      // Tenta achar a conta do usuário específico, senão pega a primeira que achar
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
    .insert({ name: name, type, household_id: householdId, icon: "arrow-right-left" }) // Ícone padrão de troca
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
    toAccountName, // NOVO CAMPO: Para transferências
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
    // 1. Achar contas de Origem e Destino
    const fromAcc = await findAccount(supabase, householdId, accountName, userId, firstName);
    const toAcc = await findAccount(supabase, householdId, toAccountName, userId, firstName);

    if (!fromAcc || !toAcc) {
      return new Response(
        JSON.stringify({ error: `Contas não encontradas: Origem(${!!fromAcc}) Destino(${!!toAcc})` }),
        { status: 400, headers: corsHeaders },
      );
    }

    // 2. Resolver Categorias "Transferência" (Uma Expense e uma Income)
    const catExpenseId = await resolveCategory(supabase, householdId, "expense", "Transferência");
    const catIncomeId = await resolveCategory(supabase, householdId, "income", "Transferência");

    // 3. Criar ID de Vínculo
    const linkedTransferId = crypto.randomUUID();

    // 4. Inserir as duas pernas
    const { error } = await supabase.from("transactions").insert([
      {
        // Saída
        amount: Math.abs(Number(amount)),
        description: description || `Transf. para ${toAcc.name}`,
        date: transactionDate,
        category_id: catExpenseId,
        household_id: householdId,
        created_by_profile_id: userId,
        payment_method_id: fromAcc.id,
        payment_method_type: fromAcc.type,
        is_paid: true, // Transferência é sempre executada na hora
        is_transfer: true,
        linked_transfer_id: linkedTransferId,
      },
      {
        // Entrada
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

    return new Response(
      JSON.stringify({
        success: true,
        isTransfer: true,
        message: `Transferido ${amount} de ${fromAcc.name} para ${toAcc.name}`,
      }),
      { status: 200, headers: corsHeaders },
    );
  }

  // =================================================================================
  // 📝 MODO TRANSAÇÃO NORMAL (COM PARCELAMENTO)
  // =================================================================================

  // 2. Resolver Categoria e Conta (Normal)
  const categoryId = await resolveCategory(supabase, householdId, type, categoryName || "Outros");

  let account = await findAccount(supabase, householdId, accountName || "Carteira", userId, firstName);

  // Fallback se não achar conta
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
      // Cria carteira padrão
      const { data: newWa } = await supabase
        .from("wallets")
        .insert({ name: "Carteira Principal", balance: 0, household_id: householdId })
        .select("id, name")
        .single();
      if (newWa) account = { id: newWa.id, name: newWa.name, type: "wallet" };
    }
  }

  const parsedInstallments = installment_total ? parseInt(installment_total) : null;

  // Lógica de Parcelas
  if (parsedInstallments && parsedInstallments > 1 && account.type === "credit_card") {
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

  // Transação Única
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
      category: { name: categoryName },
      account: { name: account.name },
    }),
    { status: 200, headers: corsHeaders },
  );
}
