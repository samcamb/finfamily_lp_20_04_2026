import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();
    const { action, secret } = body;

    const expectedSecret = Deno.env.get("N8N_WEBHOOK_SECRET");
    if (!expectedSecret || secret !== expectedSecret) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    if (action === "get_user") {
      return await handleGetUser(supabase, body);
    } else if (action === "create_transaction") {
      return await handleCreateTransaction(supabase, body);
    } else {
      return new Response(JSON.stringify({ error: "Invalid action" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: "Internal server error", details: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

async function handleGetUser(supabase: any, body: any) {
  const { telegramChatId } = body;
  if (!telegramChatId)
    return new Response(JSON.stringify({ error: "Missing telegramChatId" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, first_name, household_id")
    .eq("telegram_chat_id", telegramChatId)
    .maybeSingle();

  if (!profile)
    return new Response(JSON.stringify({ error: "User not found" }), {
      status: 404,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  return new Response(
    JSON.stringify({ userId: profile.id, householdId: profile.household_id, firstName: profile.first_name }),
    { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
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
    // New fields
    is_paid,
    receipt_url,
    installment_total
  } = body;

  if (!telegramChatId || amount === undefined || !type) {
    return new Response(JSON.stringify({ error: "Missing required fields" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // 1. Identify User and Household
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, household_id, first_name")
    .eq("telegram_chat_id", telegramChatId)
    .maybeSingle();
  if (!profile?.household_id)
    return new Response(JSON.stringify({ error: "User/Household not found" }), {
      status: 404,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  const { id: userId, household_id: householdId, first_name: firstNameRaw } = profile;
  const firstName = firstNameRaw || "Membro";

  // 2. Resolve Category
  let categoryId = null;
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

  // 3. Resolve Account
  let paymentMethodId = null;
  let paymentMethodType = null;
  let finalAccountName = null;
  const targetAccount = accountName || "Carteira";

  const findAccount = async (table: string, searchName: string) => {
    const { data } = await supabase
      .from(table)
      .select("id, name")
      .eq("household_id", householdId)
      .ilike("name", `%${searchName}%`);

    if (!data || data.length === 0) return null;
    const ownerMatch = data.find((acc: any) => acc.name.toLowerCase().includes(firstName.toLowerCase()));
    return ownerMatch ? ownerMatch : data[0];
  };

  if (!paymentMethodId) {
    const acc = await findAccount("credit_cards", targetAccount);
    if (acc) { paymentMethodId = acc.id; paymentMethodType = "credit_card"; finalAccountName = acc.name; }
  }
  if (!paymentMethodId) {
    const acc = await findAccount("bank_accounts", targetAccount);
    if (acc) { paymentMethodId = acc.id; paymentMethodType = "bank_account"; finalAccountName = acc.name; }
  }
  if (!paymentMethodId) {
    const acc = await findAccount("wallets", targetAccount);
    if (acc) { paymentMethodId = acc.id; paymentMethodType = "wallet"; finalAccountName = acc.name; }
  }

  if (!paymentMethodId) {
    const { data: defaultWallet } = await supabase
      .from("wallets")
      .select("id, name")
      .eq("household_id", householdId)
      .limit(1)
      .maybeSingle();

    if (defaultWallet) {
      paymentMethodId = defaultWallet.id;
      paymentMethodType = "wallet";
      finalAccountName = defaultWallet.name;
    } else {
      const { data: newWa } = await supabase
        .from("wallets")
        .insert({ name: "Carteira Principal", balance: 0, household_id: householdId })
        .select("id, name")
        .single();
      if (newWa) { paymentMethodId = newWa.id; paymentMethodType = "wallet"; finalAccountName = newWa.name; }
    }
  }

  // 4. Insert Transaction(s)
  const transactionDate = date ? new Date(date).toISOString() : new Date().toISOString();
  const parsedInstallments = installment_total ? parseInt(installment_total) : null;

  // Handle installments
  if (parsedInstallments && parsedInstallments > 1 && paymentMethodType === "credit_card") {
    const installmentGroupId = crypto.randomUUID();
    const transactions = [];
    const baseDate = new Date(transactionDate);

    for (let i = 0; i < parsedInstallments; i++) {
      const installmentDate = new Date(baseDate);
      installmentDate.setMonth(installmentDate.getMonth() + i);
      
      transactions.push({
        amount: Math.abs(Number(amount)),
        description: description || null,
        date: installmentDate.toISOString().split('T')[0],
        category_id: categoryId,
        household_id: householdId,
        created_by_profile_id: userId,
        payment_method_id: paymentMethodId,
        payment_method_type: paymentMethodType,
        installment_number: i + 1,
        installment_total: parsedInstallments,
        installment_group_id: installmentGroupId,
        is_paid: i === 0 ? (is_paid !== false) : false,
        receipt_url: receipt_url || null,
      });
    }

    const { data: createdTransactions, error } = await supabase
      .from("transactions")
      .insert(transactions)
      .select("id");

    if (error)
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });

    return new Response(
      JSON.stringify({
        success: true,
        transactionIds: createdTransactions.map((t: any) => t.id),
        installments: parsedInstallments,
        user: firstName,
        date: transactionDate.split("T")[0],
        amount: Math.abs(Number(amount)),
        type,
        category: { name: targetCategory },
        account: { name: finalAccountName, type: paymentMethodType },
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }

  // Single transaction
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
      is_paid: is_paid !== false,
      receipt_url: receipt_url || null,
    })
    .select("id")
    .single();

  if (error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  return new Response(
    JSON.stringify({
      success: true,
      transactionId: transaction.id,
      user: firstName,
      date: transactionDate.split("T")[0],
      amount: Math.abs(Number(amount)),
      type,
      category: { name: targetCategory },
      account: { name: finalAccountName, type: paymentMethodType },
      is_paid: is_paid !== false,
    }),
    { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
}