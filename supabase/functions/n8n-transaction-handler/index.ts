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

// Patterns for account type heuristics
const CREDIT_CARD_PATTERNS = /card|cartão|cartao|visa|master|amex|nubank|crédito|credito|roxinho|elo|hipercard/i;
const BANK_ACCOUNT_PATTERNS = /conta|bank|itaú|itau|bradesco|inter|caixa|banco|bb|santander|c6|picpay|mercado\s*pago|pagbank/i;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST")
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: corsHeaders });

  try {
    const body: RequestBody = await req.json();
    const { action, secret } = body;

    const expectedSecret = Deno.env.get("N8N_WEBHOOK_SECRET");
    if (!expectedSecret || secret !== expectedSecret) {
      console.log("[AUTH] Unauthorized request - invalid secret");
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    console.log(`[ACTION] Processing action: ${action}`);

    if (action === "get_user") return await handleGetUser(supabaseAdmin, body);
    if (action === "create_transaction") return await handleCreateTransaction(supabaseAdmin, body);

    return new Response(JSON.stringify({ error: "Invalid action" }), { status: 400, headers: corsHeaders });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[ERROR] Internal server error:", message);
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

  if (!profile) {
    console.log(`[GET_USER] User not found for telegramChatId: ${telegramChatId}`);
    return new Response(JSON.stringify({ error: "User not found" }), { status: 404, headers: corsHeaders });
  }

  console.log(`[GET_USER] Found user: ${profile.first_name} (${profile.id})`);
  return new Response(
    JSON.stringify({ userId: profile.id, householdId: profile.household_id, firstName: profile.first_name }),
    { status: 200, headers: corsHeaders },
  );
}

// --- HANDLE CREATE TRANSACTION (REWRITTEN) ---
async function handleCreateTransaction(supabase: SupabaseClient, body: RequestBody): Promise<Response> {
  const { telegramChatId, amount, description, categoryName, accountName, type, date } = body;

  // Validation
  if (!telegramChatId || amount === undefined || !type) {
    console.log("[CREATE_TX] Missing required fields");
    return new Response(JSON.stringify({ error: "Missing required fields: telegramChatId, amount, type" }), { 
      status: 400, 
      headers: corsHeaders 
    });
  }

  // =============================================
  // 1. IDENTIFICAÇÃO DO USUÁRIO COM FIRST_NAME
  // =============================================
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, household_id, first_name")
    .eq("telegram_chat_id", telegramChatId)
    .maybeSingle();

  if (!profile?.household_id) {
    console.log(`[CREATE_TX] User/Household not found for telegramChatId: ${telegramChatId}`);
    return new Response(JSON.stringify({ error: "User/Household not found" }), { status: 404, headers: corsHeaders });
  }

  const userId = profile.id;
  const householdId = profile.household_id;
  const firstName = profile.first_name || "User";

  console.log(`[CREATE_TX] User identified: ${firstName} (household: ${householdId})`);

  // =============================================
  // 2. TRATAMENTO DE DATA (TIMEZONE FIX)
  // =============================================
  let transactionDate: string;
  if (date) {
    // Se a data veio do n8n, extrai apenas a parte da data (YYYY-MM-DD)
    transactionDate = date.includes("T") ? date.split("T")[0] : date;
    console.log(`[CREATE_TX] Using provided date: ${transactionDate}`);
  } else {
    // Usa a data de hoje
    transactionDate = new Date().toISOString().split("T")[0];
    console.log(`[CREATE_TX] Using today's date: ${transactionDate}`);
  }

  // =============================================
  // 3. CATEGORIAS (AUTO-CREATE INTELIGENTE)
  // =============================================
  let categoryId: string | null = null;
  const targetCategory = categoryName || "Outros";
  let categoryWasCreated = false;

  const { data: existingCats } = await supabase
    .from("categories")
    .select("id, name")
    .eq("household_id", householdId)
    .eq("type", type)
    .ilike("name", targetCategory)
    .limit(1);

  if (existingCats?.length) {
    categoryId = existingCats[0].id;
    console.log(`[CREATE_TX] Found existing category: ${existingCats[0].name}`);
  } else {
    const { data: newCat, error: catError } = await supabase
      .from("categories")
      .insert({ name: targetCategory, type, household_id: householdId, icon: "tag" })
      .select("id")
      .single();

    if (newCat) {
      categoryId = newCat.id;
      categoryWasCreated = true;
      console.log(`[CREATE_TX] Created new category: ${targetCategory}`);
    } else {
      console.error(`[CREATE_TX] Failed to create category: ${catError?.message}`);
    }
  }

  // =============================================
  // 4. CONTAS E MÉTODOS DE PAGAMENTO (LÓGICA COMPLEXA)
  // =============================================
  let paymentMethodId: string | null = null;
  let paymentMethodType: "credit_card" | "bank_account" | "wallet" | null = null;
  let finalAccountName: string | null = null;
  let accountWasCreated = false;

  if (accountName) {
    console.log(`[CREATE_TX] Searching for account: "${accountName}" (user: ${firstName})`);

    // =============================================
    // 4A. BUSCA COM PRIORIDADE AO DONO
    // =============================================
    
    // Helper function to find best match with owner priority
    const findBestMatch = (accounts: { id: string; name: string }[] | null): { id: string; name: string } | null => {
      if (!accounts?.length) return null;
      
      // Se só tem um resultado, retorna ele
      if (accounts.length === 1) return accounts[0];
      
      // Desempate: prioriza a conta que contém o first_name do usuário
      const ownerAccount = accounts.find(acc => 
        acc.name.toLowerCase().includes(firstName.toLowerCase())
      );
      
      if (ownerAccount) {
        console.log(`[CREATE_TX] Found owner-prioritized account: ${ownerAccount.name}`);
        return ownerAccount;
      }
      
      // Se não encontrou com o nome do dono, retorna o primeiro
      return accounts[0];
    };

    // A. Busca em Cartões de Crédito (com % para match parcial)
    const { data: creditCards } = await supabase
      .from("credit_cards")
      .select("id, name")
      .eq("household_id", householdId)
      .ilike("name", `%${accountName}%`);

    const bestCard = findBestMatch(creditCards);
    if (bestCard) {
      paymentMethodId = bestCard.id;
      paymentMethodType = "credit_card";
      finalAccountName = bestCard.name;
      console.log(`[CREATE_TX] Matched credit_card: ${bestCard.name}`);
    }

    // B. Se não achou, busca em Contas Bancárias
    if (!paymentMethodId) {
      const { data: bankAccounts } = await supabase
        .from("bank_accounts")
        .select("id, name")
        .eq("household_id", householdId)
        .ilike("name", `%${accountName}%`);

      const bestBank = findBestMatch(bankAccounts);
      if (bestBank) {
        paymentMethodId = bestBank.id;
        paymentMethodType = "bank_account";
        finalAccountName = bestBank.name;
        console.log(`[CREATE_TX] Matched bank_account: ${bestBank.name}`);
      }
    }

    // C. Se não achou, busca em Carteiras
    if (!paymentMethodId) {
      const { data: wallets } = await supabase
        .from("wallets")
        .select("id, name")
        .eq("household_id", householdId)
        .ilike("name", `%${accountName}%`);

      const bestWallet = findBestMatch(wallets);
      if (bestWallet) {
        paymentMethodId = bestWallet.id;
        paymentMethodType = "wallet";
        finalAccountName = bestWallet.name;
        console.log(`[CREATE_TX] Matched wallet: ${bestWallet.name}`);
      }
    }

    // =============================================
    // 4B. CRIAÇÃO AUTOMÁTICA (SE NÃO ACHOU NADA)
    // =============================================
    if (!paymentMethodId) {
      // Define o nome da nova conta como: accountName + firstName
      const newAccountName = `${accountName} ${firstName}`;
      console.log(`[CREATE_TX] Account not found. Creating: "${newAccountName}"`);

      // Heurística para decidir em qual tabela criar
      if (CREDIT_CARD_PATTERNS.test(accountName)) {
        // Cria como Cartão de Crédito
        const { data: newCC, error: ccError } = await supabase
          .from("credit_cards")
          .insert({
            name: newAccountName,
            bank: accountName, // Usa o nome original como banco
            credit_limit: 0,
            current_balance: 0,
            closing_day: 1,
            due_day: 10,
            household_id: householdId,
          })
          .select("id")
          .single();

        if (newCC) {
          paymentMethodId = newCC.id;
          paymentMethodType = "credit_card";
          finalAccountName = newAccountName;
          accountWasCreated = true;
          console.log(`[CREATE_TX] Created credit_card: ${newAccountName}`);
        } else {
          console.error(`[CREATE_TX] Failed to create credit_card: ${ccError?.message}`);
        }
      } else if (BANK_ACCOUNT_PATTERNS.test(accountName)) {
        // Cria como Conta Bancária
        const { data: newBA, error: baError } = await supabase
          .from("bank_accounts")
          .insert({
            name: newAccountName,
            bank: accountName,
            account_type: "checking",
            balance: 0,
            household_id: householdId,
          })
          .select("id")
          .single();

        if (newBA) {
          paymentMethodId = newBA.id;
          paymentMethodType = "bank_account";
          finalAccountName = newAccountName;
          accountWasCreated = true;
          console.log(`[CREATE_TX] Created bank_account: ${newAccountName}`);
        } else {
          console.error(`[CREATE_TX] Failed to create bank_account: ${baError?.message}`);
        }
      } else {
        // Default: Cria como Carteira (Wallet)
        const { data: newWa, error: waError } = await supabase
          .from("wallets")
          .insert({
            name: newAccountName,
            balance: 0,
            household_id: householdId,
          })
          .select("id")
          .single();

        if (newWa) {
          paymentMethodId = newWa.id;
          paymentMethodType = "wallet";
          finalAccountName = newAccountName;
          accountWasCreated = true;
          console.log(`[CREATE_TX] Created wallet: ${newAccountName}`);
        } else {
          console.error(`[CREATE_TX] Failed to create wallet: ${waError?.message}`);
        }
      }
    }
  }

  // =============================================
  // 5. INSERIR TRANSAÇÃO
  // =============================================
  const { data: transaction, error: txError } = await supabase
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

  if (txError) {
    console.error(`[CREATE_TX] Failed to create transaction: ${txError.message}`);
    return new Response(JSON.stringify({ error: txError.message }), { status: 500, headers: corsHeaders });
  }

  // =============================================
  // 6. RESPONSE DE SUCESSO DETALHADA
  // =============================================
  const response = {
    success: true,
    transactionId: transaction.id,
    user: firstName,
    date: transactionDate,
    amount: Math.abs(Number(amount)),
    type,
    category: {
      name: targetCategory,
      wasCreated: categoryWasCreated,
    },
    account: finalAccountName ? {
      name: finalAccountName,
      type: paymentMethodType,
      wasCreated: accountWasCreated,
    } : null,
  };

  console.log(`[CREATE_TX] Success! Transaction ID: ${transaction.id}`);
  return new Response(JSON.stringify(response), { status: 200, headers: corsHeaders });
}
