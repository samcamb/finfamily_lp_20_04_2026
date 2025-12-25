import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface RequestBody {
  action: string;
  secret: string;
  telegramChatId?: string;
  amount?: number;
  description?: string;
  categoryName?: string;
  accountName?: string;
  type?: "income" | "expense";
  date?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST")
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: corsHeaders });

  try {
    const body: RequestBody = await req.json();
    const { action, secret } = body;

    const expectedSecret = Deno.env.get("N8N_WEBHOOK_SECRET");
    if (!expectedSecret || secret !== expectedSecret) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    if (action === "get_user") return await handleGetUser(supabaseAdmin, body);
    if (action === "create_transaction") return await handleCreateTransaction(supabaseAdmin, body);

    return new Response(JSON.stringify({ error: "Invalid action" }), { status: 400, headers: corsHeaders });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: "Internal server error", details: message }), {
      status: 500,
      headers: corsHeaders,
    });
  }
});

// --- HANDLE GET USER ---
async function handleGetUser(supabase: SupabaseClient, body: RequestBody): Promise<Response> {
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

// --- HANDLE CREATE TRANSACTION ---
async function handleCreateTransaction(supabase: SupabaseClient, body: RequestBody): Promise<Response> {
  const { telegramChatId, amount, description, categoryName, accountName, type, date } = body;

  if (!telegramChatId || amount === undefined || !type) {
    return new Response(JSON.stringify({ error: "Missing required fields" }), { status: 400, headers: corsHeaders });
  }

  // 1. Identificar Usuário e Household
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, household_id")
    .eq("telegram_chat_id", telegramChatId)
    .maybeSingle();
  if (!profile?.household_id)
    return new Response(JSON.stringify({ error: "User/Household not found" }), { status: 404, headers: corsHeaders });

  const { id: userId, household_id: householdId } = profile;

  // 2. Resolver Categoria (Busca ou Cria)
  let categoryId: string | null = null;
  const targetCategory = categoryName || "Outros";

  const { data: existingCats } = await supabase
    .from("categories")
    .select("id")
    .eq("household_id", householdId)
    .eq("type", type)
    .ilike("name", targetCategory)
    .limit(1);

  if (existingCats?.length) {
    categoryId = existingCats[0].id;
  } else {
    const { data: newCat } = await supabase
      .from("categories")
      .insert({ name: targetCategory, type, household_id: householdId, icon: "tag" })
      .select("id")
      .single();
    if (newCat) categoryId = newCat.id;
  }

  // 3. Resolver Conta (A Lógica Complexa de 3 Tabelas)
  let paymentMethodId: string | null = null;
  let paymentMethodType: string | null = null;

  if (accountName) {
    // A. Tenta achar em Cartões de Crédito
    const { data: cc } = await supabase
      .from("credit_cards")
      .select("id")
      .eq("household_id", householdId)
      .ilike("name", accountName)
      .maybeSingle();
    if (cc) {
      paymentMethodId = cc.id;
      paymentMethodType = "credit_card";
    }

    // B. Se não achou, tenta em Contas Bancárias
    if (!paymentMethodId) {
      const { data: ba } = await supabase
        .from("bank_accounts")
        .select("id")
        .eq("household_id", householdId)
        .ilike("name", accountName)
        .maybeSingle();
      if (ba) {
        paymentMethodId = ba.id;
        paymentMethodType = "bank_account";
      }
    }

    // C. Se não achou, tenta em Carteiras
    if (!paymentMethodId) {
      const { data: wa } = await supabase
        .from("wallets")
        .select("id")
        .eq("household_id", householdId)
        .ilike("name", accountName)
        .maybeSingle();
      if (wa) {
        paymentMethodId = wa.id;
        paymentMethodType = "wallet";
      }
    }

    // D. Se não existe em lugar nenhum -> CRIA UMA NOVA
    if (!paymentMethodId) {
      console.log(`Conta '${accountName}' não encontrada. Criando nova...`);

      // Heurística simples: se tem "Card", "Visa" ou "Master" no nome, cria como Cartão. Senão, cria como Carteira.
      const isCard = /card|visa|master|nubank/i.test(accountName);

      if (isCard) {
        const { data: newCC } = await supabase
          .from("credit_cards")
          .insert({
            name: accountName,
            bank: "Unknown",
            credit_limit: 0,
            closing_day: 1,
            due_day: 10,
            household_id: householdId,
          })
          .select("id")
          .single();
        if (newCC) {
          paymentMethodId = newCC.id;
          paymentMethodType = "credit_card";
        }
      } else {
        // Default seguro: Carteira (Wallet)
        const { data: newWa } = await supabase
          .from("wallets")
          .insert({ name: accountName, balance: 0, household_id: householdId })
          .select("id")
          .single();
        if (newWa) {
          paymentMethodId = newWa.id;
          paymentMethodType = "wallet";
        }
      }
    }
  }

  // 4. Inserir Transação
  const transactionDate = date ? new Date(date).toISOString() : new Date().toISOString();

  const { data: transaction, error } = await supabase
    .from("transactions")
    .insert({
      amount: Math.abs(Number(amount)),
      description: description || null,
      date: transactionDate,
      category_id: categoryId,
      household_id: householdId,
      created_by_profile_id: userId,
      payment_method_id: paymentMethodId,
      payment_method_type: paymentMethodType,
    })
    .select("id")
    .single();

  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });

  return new Response(JSON.stringify({ success: true, transactionId: transaction.id }), {
    status: 200,
    headers: corsHeaders,
  });
}
