import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Only accept POST requests
  if (req.method !== 'POST') {
    console.log('Method not allowed:', req.method);
    return new Response(
      JSON.stringify({ error: 'Method not allowed' }),
      { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  try {
    const body = await req.json();
    const { action, secret } = body;

    console.log('Received request with action:', action);

    // Validate secret
    const expectedSecret = Deno.env.get('N8N_WEBHOOK_SECRET');
    if (!expectedSecret || secret !== expectedSecret) {
      console.log('Invalid secret provided');
      return new Response(
        JSON.stringify({ error: 'Unauthorized: invalid secret' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create Supabase Admin Client (bypasses RLS)
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !supabaseServiceKey) {
      console.error('Missing Supabase environment variables');
      return new Response(
        JSON.stringify({ error: 'Server configuration error' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });

    // Route based on action
    if (action === 'get_user') {
      return await handleGetUser(supabaseAdmin, body);
    } else if (action === 'create_transaction') {
      return await handleCreateTransaction(supabaseAdmin, body);
    } else {
      console.log('Invalid action:', action);
      return new Response(
        JSON.stringify({ error: 'Invalid action. Use "get_user" or "create_transaction"' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

  } catch (error) {
    console.error('Unexpected error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: 'Internal server error', details: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function handleGetUser(supabaseAdmin: any, body: any) {
  const { telegramChatId } = body;

  if (!telegramChatId) {
    console.log('Missing telegramChatId');
    return new Response(
      JSON.stringify({ error: 'Missing required field: telegramChatId' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  console.log('Looking up user by telegramChatId:', telegramChatId);

  const { data: profile, error } = await supabaseAdmin
    .from('profiles')
    .select('id, first_name, household_id')
    .eq('telegram_chat_id', telegramChatId)
    .maybeSingle();

  if (error) {
    console.error('Database error:', error);
    return new Response(
      JSON.stringify({ error: 'Database error', details: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  if (!profile) {
    console.log('User not found for telegramChatId:', telegramChatId);
    return new Response(
      JSON.stringify({ error: 'User not found' }),
      { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  console.log('Found user:', profile.id);

  return new Response(
    JSON.stringify({
      userId: profile.id,
      householdId: profile.household_id,
      firstName: profile.first_name
    }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}

async function handleCreateTransaction(supabaseAdmin: any, body: any) {
  const { telegramChatId, amount, description, categoryName, type } = body;

  // Validate required fields
  if (!telegramChatId || amount === undefined || !type) {
    console.log('Missing required fields for create_transaction');
    return new Response(
      JSON.stringify({ error: 'Missing required fields: telegramChatId, amount, type' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  // Validate type
  if (type !== 'income' && type !== 'expense') {
    console.log('Invalid type:', type);
    return new Response(
      JSON.stringify({ error: 'Invalid type. Use "income" or "expense"' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  console.log('Creating transaction for telegramChatId:', telegramChatId);

  // 1. Get user profile
  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('id, household_id')
    .eq('telegram_chat_id', telegramChatId)
    .maybeSingle();

  if (profileError) {
    console.error('Database error finding profile:', profileError);
    return new Response(
      JSON.stringify({ error: 'Database error', details: profileError.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  if (!profile || !profile.household_id) {
    console.log('User not found or no household for telegramChatId:', telegramChatId);
    return new Response(
      JSON.stringify({ error: 'User not found or not associated with a household' }),
      { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const userId = profile.id;
  const householdId = profile.household_id;

  console.log('Found user:', userId, 'household:', householdId);

  // 2. Find category
  let categoryId: string | null = null;

  if (categoryName) {
    // Try to find category by name (case-insensitive partial match)
    const { data: categories, error: catError } = await supabaseAdmin
      .from('categories')
      .select('id, name')
      .eq('household_id', householdId)
      .eq('type', type)
      .ilike('name', `%${categoryName}%`)
      .limit(1);

    if (catError) {
      console.error('Error finding category:', catError);
    } else if (categories && categories.length > 0) {
      categoryId = categories[0].id;
      console.log('Found matching category:', categories[0].name);
    }
  }

  // 3. If no category found, look for "Outros" or create it
  if (!categoryId) {
    console.log('No matching category found, looking for "Outros"');

    const { data: outrosCategory, error: outrosError } = await supabaseAdmin
      .from('categories')
      .select('id')
      .eq('household_id', householdId)
      .eq('type', type)
      .ilike('name', 'outros')
      .maybeSingle();

    if (outrosError) {
      console.error('Error finding Outros category:', outrosError);
    } else if (outrosCategory) {
      categoryId = outrosCategory.id;
      console.log('Using existing "Outros" category');
    } else {
      // Create "Outros" category
      console.log('Creating new "Outros" category');
      const { data: newCategory, error: createCatError } = await supabaseAdmin
        .from('categories')
        .insert({
          name: 'Outros',
          type: type,
          household_id: householdId,
          icon: 'tag'
        })
        .select('id')
        .single();

      if (createCatError) {
        console.error('Error creating Outros category:', createCatError);
      } else if (newCategory) {
        categoryId = newCategory.id;
        console.log('Created new "Outros" category:', categoryId);
      }
    }
  }

  // 4. Insert transaction
  const transactionAmount = Math.abs(Number(amount));
  
  const { data: transaction, error: transactionError } = await supabaseAdmin
    .from('transactions')
    .insert({
      amount: transactionAmount,
      description: description || null,
      date: new Date().toISOString().split('T')[0], // YYYY-MM-DD format
      category_id: categoryId,
      household_id: householdId,
      created_by_profile_id: userId
    })
    .select('id')
    .single();

  if (transactionError) {
    console.error('Error creating transaction:', transactionError);
    return new Response(
      JSON.stringify({ error: 'Failed to create transaction', details: transactionError.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  console.log('Transaction created successfully:', transaction.id);

  return new Response(
    JSON.stringify({
      success: true,
      transactionId: transaction.id,
      categoryId: categoryId
    }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}
