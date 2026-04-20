import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SUPER_ADMIN_EMAILS = [
  "samucambui@gmail.com",
  "mylla@myllamagalhaes.com.br",
];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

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

    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const callerEmail = (user.email || "").toLowerCase();
    const isSuperAdmin = SUPER_ADMIN_EMAILS.includes(callerEmail);

    // Check role-based admin (any user with role 'admin' in user_roles)
    const { data: adminRole } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle();
    const hasAdminRole = !!adminRole;

    if (!isSuperAdmin && !hasAdminRole) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // For non-super admins, scope everything to their household
    let callerHouseholdId: string | null = null;
    if (!isSuperAdmin) {
      const { data: callerProfile } = await adminClient
        .from("profiles")
        .select("household_id")
        .eq("id", user.id)
        .maybeSingle();
      callerHouseholdId = callerProfile?.household_id ?? null;
      if (!callerHouseholdId) {
        return new Response(JSON.stringify({ error: "No household" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const body = await req.json().catch(() => ({}));
    const action = body.action || "list";

    // Helper: ensure non-super admins can only act on their own household
    const assertScopeHousehold = (householdId: string | null | undefined) => {
      if (!isSuperAdmin && householdId !== callerHouseholdId) {
        throw new Error("Forbidden: out of scope");
      }
    };

    if (action === "list") {
      let households;
      let profiles;

      if (isSuperAdmin) {
        const { data: hs } = await adminClient.from("households").select("*");
        const { data: ps } = await adminClient.from("profiles").select("*");
        households = hs || [];
        profiles = ps || [];
      } else {
        const { data: hs } = await adminClient
          .from("households")
          .select("*")
          .eq("id", callerHouseholdId!);
        const { data: ps } = await adminClient
          .from("profiles")
          .select("*")
          .eq("household_id", callerHouseholdId!);
        households = hs || [];
        profiles = ps || [];
      }

      const profileIds = profiles.map((p: any) => p.id);

      // Get auth users — for non-super, filter to profileIds
      const { data: authUsers, error: authErr } = await adminClient.auth.admin.listUsers({ perPage: 1000 });
      if (authErr) throw authErr;

      const filteredUsers = isSuperAdmin
        ? authUsers.users
        : authUsers.users.filter((u) => profileIds.includes(u.id));

      // Get roles — for non-super, only roles for their members
      let roles;
      if (isSuperAdmin) {
        const { data } = await adminClient.from("user_roles").select("*");
        roles = data || [];
      } else {
        const { data } = await adminClient
          .from("user_roles")
          .select("*")
          .in("user_id", profileIds.length ? profileIds : ["00000000-0000-0000-0000-000000000000"]);
        roles = data || [];
      }

      return new Response(
        JSON.stringify({
          users: filteredUsers.map((u) => ({
            id: u.id,
            email: u.email,
            created_at: u.created_at,
          })),
          profiles,
          households,
          roles,
          caller: { isSuperAdmin, householdId: callerHouseholdId },
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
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
      assertScopeHousehold(household_id);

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
      if (!isSuperAdmin) {
        return new Response(JSON.stringify({ error: "Forbidden: super admin only" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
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

      // Non-super admin: ensure target is in same household
      if (!isSuperAdmin) {
        const { data: targetProfile } = await adminClient
          .from("profiles")
          .select("household_id")
          .eq("id", targetUserId)
          .maybeSingle();
        if (!targetProfile || targetProfile.household_id !== callerHouseholdId) {
          return new Response(JSON.stringify({ error: "Forbidden: out of scope" }), {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
      }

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
      assertScopeHousehold(household_id);

      const { data: newUser, error: createErr } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { first_name: first_name || "" },
      });
      if (createErr) throw createErr;

      const { error: profileErr } = await adminClient
        .from("profiles")
        .update({ household_id, first_name: first_name || null })
        .eq("id", newUser.user.id);
      if (profileErr) throw profileErr;

      const { error: roleErr } = await adminClient
        .from("user_roles")
        .insert({ user_id: newUser.user.id, role: role || "parent" });
      if (roleErr) throw roleErr;

      return new Response(
        JSON.stringify({ success: true, user: { id: newUser.user.id, email: newUser.user.email } }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (action === "delete_user") {
      if (!isSuperAdmin) {
        return new Response(JSON.stringify({ error: "Forbidden: super admin only" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { user_id: targetUserId } = body;
      if (!targetUserId) {
        return new Response(JSON.stringify({ error: "user_id required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (targetUserId === user.id) {
        return new Response(JSON.stringify({ error: "Cannot delete yourself" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Clean up app data first (RLS bypassed by service role)
      await adminClient.from("user_roles").delete().eq("user_id", targetUserId);
      await adminClient.from("profiles").delete().eq("id", targetUserId);

      const { error: delErr } = await adminClient.auth.admin.deleteUser(targetUserId);
      if (delErr) throw delErr;

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "delete_household") {
      if (!isSuperAdmin) {
        return new Response(JSON.stringify({ error: "Forbidden: super admin only" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { household_id } = body;
      if (!household_id) {
        return new Response(JSON.stringify({ error: "household_id required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Detach members from household (don't delete the auth users)
      await adminClient.from("profiles").update({ household_id: null }).eq("household_id", household_id);

      // Delete household-scoped data
      const tablesToWipe = [
        "transactions",
        "recurring_transactions",
        "category_budgets",
        "categories",
        "credit_card_invoice_payments",
        "credit_cards",
        "bank_accounts",
        "wallets",
        "goal_fund_sources",
        "financial_goals",
        "payment_method_permissions",
        "invites",
      ];
      for (const t of tablesToWipe) {
        await adminClient.from(t).delete().eq("household_id", household_id);
      }

      const { error: delErr } = await adminClient.from("households").delete().eq("id", household_id);
      if (delErr) throw delErr;

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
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
