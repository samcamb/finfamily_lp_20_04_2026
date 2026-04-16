import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const ADMIN_EMAIL = "samucambui@gmail.com";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    // Validate JWT and get caller email
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const anonClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userError } = await anonClient.auth.getUser();

    if (userError || !user || user.email !== ADMIN_EMAIL) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    // Parse action from body
    const body = await req.json().catch(() => ({}));
    const action = body.action || "list";

    if (action === "list") {
      // Get all users from auth
      const { data: authUsers, error: authErr } = await adminClient.auth.admin.listUsers({ perPage: 1000 });
      if (authErr) throw authErr;

      // Get all profiles
      const { data: profiles } = await adminClient.from("profiles").select("*");

      // Get all households
      const { data: households } = await adminClient.from("households").select("*");

      // Get all user roles
      const { data: roles } = await adminClient.from("user_roles").select("*");

      return new Response(
        JSON.stringify({
          users: authUsers.users.map((u) => ({
            id: u.id,
            email: u.email,
            created_at: u.created_at,
          })),
          profiles: profiles || [],
          households: households || [],
          roles: roles || [],
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "update_household") {
      const { household_id, is_authorized, plan_tier } = body;
      if (!household_id) {
        return new Response(JSON.stringify({ error: "household_id required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const updateData: Record<string, unknown> = {};
      if (typeof is_authorized === "boolean") updateData.is_authorized = is_authorized;
      if (plan_tier) updateData.plan_tier = plan_tier;

      const { error } = await adminClient.from("households").update(updateData).eq("id", household_id);
      if (error) throw error;

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "create_household") {
      const { name, plan_tier, email } = body;
      if (!name) {
        return new Response(JSON.stringify({ error: "name required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data, error } = await adminClient
        .from("households")
        .insert({ name, plan_tier: plan_tier || "free", created_by: user.id })
        .select()
        .single();
      if (error) throw error;

      let invite_code = null;
      if (email) {
        const code = Array.from(crypto.getRandomValues(new Uint8Array(4)))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("")
          .toUpperCase();

        const expires_at = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

        const { error: inviteErr } = await adminClient.from("invites").insert({
          email,
          code,
          household_id: data.id,
          invited_by: user.id,
          status: "pending",
          expires_at,
        });
        if (inviteErr) throw inviteErr;
        invite_code = code;
      }

      return new Response(JSON.stringify({ household: data, invite_code }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "update_role") {
      const { user_id: targetUserId, role } = body;
      if (!targetUserId || !role) {
        return new Response(JSON.stringify({ error: "user_id and role required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Delete existing roles and insert new one
      await adminClient.from("user_roles").delete().eq("user_id", targetUserId);
      const { error } = await adminClient.from("user_roles").insert({ user_id: targetUserId, role });
      if (error) throw error;

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "create_user") {
      const { email, password, first_name, household_id, role } = body;
      if (!email || !password || !household_id) {
        return new Response(JSON.stringify({ error: "email, password, and household_id required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Create user with email already confirmed
      const { data: newUser, error: createErr } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { first_name: first_name || "" },
      });
      if (createErr) throw createErr;

      // Update profile with household_id and first_name
      const { error: profileErr } = await adminClient
        .from("profiles")
        .update({ household_id, first_name: first_name || null })
        .eq("id", newUser.user.id);
      if (profileErr) throw profileErr;

      // Assign role
      const { error: roleErr } = await adminClient
        .from("user_roles")
        .insert({ user_id: newUser.user.id, role: role || "parent" });
      if (roleErr) throw roleErr;

      return new Response(
        JSON.stringify({ success: true, user: { id: newUser.user.id, email: newUser.user.email } }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(JSON.stringify({ error: "Unknown action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
