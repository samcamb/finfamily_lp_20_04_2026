export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      bank_accounts: {
        Row: {
          account_type: string | null
          acted_by_admin_id: string | null
          balance: number | null
          balance_date: string | null
          bank: string | null
          created_at: string
          household_id: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          account_type?: string | null
          acted_by_admin_id?: string | null
          balance?: number | null
          balance_date?: string | null
          bank?: string | null
          created_at?: string
          household_id: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          account_type?: string | null
          acted_by_admin_id?: string | null
          balance?: number | null
          balance_date?: string | null
          bank?: string | null
          created_at?: string
          household_id?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_accounts_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          acted_by_admin_id: string | null
          budget_group: string | null
          created_at: string
          household_id: string
          icon: string | null
          id: string
          name: string
          parent_category_id: string | null
          type: Database["public"]["Enums"]["category_type"]
        }
        Insert: {
          acted_by_admin_id?: string | null
          budget_group?: string | null
          created_at?: string
          household_id: string
          icon?: string | null
          id?: string
          name: string
          parent_category_id?: string | null
          type: Database["public"]["Enums"]["category_type"]
        }
        Update: {
          acted_by_admin_id?: string | null
          budget_group?: string | null
          created_at?: string
          household_id?: string
          icon?: string | null
          id?: string
          name?: string
          parent_category_id?: string | null
          type?: Database["public"]["Enums"]["category_type"]
        }
        Relationships: [
          {
            foreignKeyName: "categories_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "categories_parent_category_id_fkey"
            columns: ["parent_category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      category_budgets: {
        Row: {
          acted_by_admin_id: string | null
          budget_percentage: number | null
          category_id: string
          created_at: string | null
          household_id: string
          id: string
          monthly_limit: number
          updated_at: string | null
        }
        Insert: {
          acted_by_admin_id?: string | null
          budget_percentage?: number | null
          category_id: string
          created_at?: string | null
          household_id: string
          id?: string
          monthly_limit?: number
          updated_at?: string | null
        }
        Update: {
          acted_by_admin_id?: string | null
          budget_percentage?: number | null
          category_id?: string
          created_at?: string | null
          household_id?: string
          id?: string
          monthly_limit?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "category_budgets_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: true
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_card_invoice_payments: {
        Row: {
          acted_by_admin_id: string | null
          amount_paid: number
          card_id: string
          created_at: string
          created_by_profile_id: string | null
          household_id: string
          id: string
          invoice_month: string
          paid_at: string
          source_payment_method_id: string
          source_payment_method_type: Database["public"]["Enums"]["payment_method_type"]
          transaction_id: string | null
          updated_at: string
        }
        Insert: {
          acted_by_admin_id?: string | null
          amount_paid?: number
          card_id: string
          created_at?: string
          created_by_profile_id?: string | null
          household_id: string
          id?: string
          invoice_month: string
          paid_at?: string
          source_payment_method_id: string
          source_payment_method_type: Database["public"]["Enums"]["payment_method_type"]
          transaction_id?: string | null
          updated_at?: string
        }
        Update: {
          acted_by_admin_id?: string | null
          amount_paid?: number
          card_id?: string
          created_at?: string
          created_by_profile_id?: string | null
          household_id?: string
          id?: string
          invoice_month?: string
          paid_at?: string
          source_payment_method_id?: string
          source_payment_method_type?: Database["public"]["Enums"]["payment_method_type"]
          transaction_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      credit_cards: {
        Row: {
          acted_by_admin_id: string | null
          bank: string | null
          closing_day: number | null
          created_at: string
          credit_limit: number | null
          current_balance: number | null
          due_day: number | null
          household_id: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          acted_by_admin_id?: string | null
          bank?: string | null
          closing_day?: number | null
          created_at?: string
          credit_limit?: number | null
          current_balance?: number | null
          due_day?: number | null
          household_id: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          acted_by_admin_id?: string | null
          bank?: string | null
          closing_day?: number | null
          created_at?: string
          credit_limit?: number | null
          current_balance?: number | null
          due_day?: number | null
          household_id?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_cards_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_goals: {
        Row: {
          acted_by_admin_id: string | null
          color: string | null
          created_at: string
          created_by: string | null
          current_amount: number | null
          deadline: string | null
          household_id: string
          icon: string | null
          id: string
          name: string
          status: string | null
          target_amount: number
          updated_at: string
        }
        Insert: {
          acted_by_admin_id?: string | null
          color?: string | null
          created_at?: string
          created_by?: string | null
          current_amount?: number | null
          deadline?: string | null
          household_id: string
          icon?: string | null
          id?: string
          name: string
          status?: string | null
          target_amount: number
          updated_at?: string
        }
        Update: {
          acted_by_admin_id?: string | null
          color?: string | null
          created_at?: string
          created_by?: string | null
          current_amount?: number | null
          deadline?: string | null
          household_id?: string
          icon?: string | null
          id?: string
          name?: string
          status?: string | null
          target_amount?: number
          updated_at?: string
        }
        Relationships: []
      }
      goal_fund_sources: {
        Row: {
          acted_by_admin_id: string | null
          amount: number
          created_at: string | null
          goal_id: string
          household_id: string
          id: string
          payment_method_id: string
          payment_method_type: Database["public"]["Enums"]["payment_method_type"]
          updated_at: string | null
        }
        Insert: {
          acted_by_admin_id?: string | null
          amount?: number
          created_at?: string | null
          goal_id: string
          household_id: string
          id?: string
          payment_method_id: string
          payment_method_type: Database["public"]["Enums"]["payment_method_type"]
          updated_at?: string | null
        }
        Update: {
          acted_by_admin_id?: string | null
          amount?: number
          created_at?: string | null
          goal_id?: string
          household_id?: string
          id?: string
          payment_method_id?: string
          payment_method_type?: Database["public"]["Enums"]["payment_method_type"]
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "goal_fund_sources_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "financial_goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_fund_sources_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      households: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_authorized: boolean
          monthly_salary: number | null
          name: string
          plan_tier: Database["public"]["Enums"]["plan_tier"]
          timezone: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_authorized?: boolean
          monthly_salary?: number | null
          name: string
          plan_tier?: Database["public"]["Enums"]["plan_tier"]
          timezone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_authorized?: boolean
          monthly_salary?: number | null
          name?: string
          plan_tier?: Database["public"]["Enums"]["plan_tier"]
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      invites: {
        Row: {
          acted_by_admin_id: string | null
          code: string
          created_at: string
          email: string
          expires_at: string
          household_id: string
          id: string
          invited_by: string
          status: string
        }
        Insert: {
          acted_by_admin_id?: string | null
          code: string
          created_at?: string
          email: string
          expires_at?: string
          household_id: string
          id?: string
          invited_by: string
          status?: string
        }
        Update: {
          acted_by_admin_id?: string | null
          code?: string
          created_at?: string
          email?: string
          expires_at?: string
          household_id?: string
          id?: string
          invited_by?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "invites_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_method_permissions: {
        Row: {
          acted_by_admin_id: string | null
          can_transact: boolean | null
          can_view: boolean | null
          created_at: string | null
          granted_by: string | null
          household_id: string
          id: string
          payment_method_id: string
          payment_method_type: Database["public"]["Enums"]["payment_method_type"]
          updated_at: string | null
          user_id: string
        }
        Insert: {
          acted_by_admin_id?: string | null
          can_transact?: boolean | null
          can_view?: boolean | null
          created_at?: string | null
          granted_by?: string | null
          household_id: string
          id?: string
          payment_method_id: string
          payment_method_type: Database["public"]["Enums"]["payment_method_type"]
          updated_at?: string | null
          user_id: string
        }
        Update: {
          acted_by_admin_id?: string | null
          can_transact?: boolean | null
          can_view?: boolean | null
          created_at?: string | null
          granted_by?: string | null
          household_id?: string
          id?: string
          payment_method_id?: string
          payment_method_type?: Database["public"]["Enums"]["payment_method_type"]
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_method_permissions_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_method_permissions_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_method_permissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          first_name: string | null
          household_id: string | null
          id: string
          telegram_chat_id: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          first_name?: string | null
          household_id?: string | null
          id: string
          telegram_chat_id?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          first_name?: string | null
          household_id?: string | null
          id?: string
          telegram_chat_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      recurring_transactions: {
        Row: {
          acted_by_admin_id: string | null
          amount: number
          category_id: string | null
          created_at: string
          created_by: string | null
          day_of_month: number | null
          end_date: string | null
          frequency: string
          household_id: string
          id: string
          is_active: boolean | null
          name: string
          payment_method_id: string | null
          payment_method_type:
            | Database["public"]["Enums"]["payment_method_type"]
            | null
          start_date: string
          type: string
          updated_at: string
          year: number | null
        }
        Insert: {
          acted_by_admin_id?: string | null
          amount: number
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          day_of_month?: number | null
          end_date?: string | null
          frequency?: string
          household_id: string
          id?: string
          is_active?: boolean | null
          name: string
          payment_method_id?: string | null
          payment_method_type?:
            | Database["public"]["Enums"]["payment_method_type"]
            | null
          start_date?: string
          type: string
          updated_at?: string
          year?: number | null
        }
        Update: {
          acted_by_admin_id?: string | null
          amount?: number
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          day_of_month?: number | null
          end_date?: string | null
          frequency?: string
          household_id?: string
          id?: string
          is_active?: boolean | null
          name?: string
          payment_method_id?: string | null
          payment_method_type?:
            | Database["public"]["Enums"]["payment_method_type"]
            | null
          start_date?: string
          type?: string
          updated_at?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "recurring_transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          acted_by_admin_id: string | null
          amount: number
          category_id: string | null
          created_at: string
          created_by_profile_id: string | null
          date: string
          description: string | null
          household_id: string
          id: string
          installment_group_id: string | null
          installment_number: number | null
          installment_total: number | null
          invoice_date: string | null
          is_paid: boolean | null
          is_transfer: boolean | null
          linked_transfer_id: string | null
          payment_method_id: string | null
          payment_method_type:
            | Database["public"]["Enums"]["payment_method_type"]
            | null
          receipt_url: string | null
          recurring_transaction_id: string | null
          updated_at: string
        }
        Insert: {
          acted_by_admin_id?: string | null
          amount: number
          category_id?: string | null
          created_at?: string
          created_by_profile_id?: string | null
          date?: string
          description?: string | null
          household_id: string
          id?: string
          installment_group_id?: string | null
          installment_number?: number | null
          installment_total?: number | null
          invoice_date?: string | null
          is_paid?: boolean | null
          is_transfer?: boolean | null
          linked_transfer_id?: string | null
          payment_method_id?: string | null
          payment_method_type?:
            | Database["public"]["Enums"]["payment_method_type"]
            | null
          receipt_url?: string | null
          recurring_transaction_id?: string | null
          updated_at?: string
        }
        Update: {
          acted_by_admin_id?: string | null
          amount?: number
          category_id?: string | null
          created_at?: string
          created_by_profile_id?: string | null
          date?: string
          description?: string | null
          household_id?: string
          id?: string
          installment_group_id?: string | null
          installment_number?: number | null
          installment_total?: number | null
          invoice_date?: string | null
          is_paid?: boolean | null
          is_transfer?: boolean | null
          linked_transfer_id?: string | null
          payment_method_id?: string | null
          payment_method_type?:
            | Database["public"]["Enums"]["payment_method_type"]
            | null
          receipt_url?: string | null
          recurring_transaction_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_created_by_profile_id_fkey"
            columns: ["created_by_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_recurring_transaction_id_fkey"
            columns: ["recurring_transaction_id"]
            isOneToOne: false
            referencedRelation: "recurring_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      wallets: {
        Row: {
          acted_by_admin_id: string | null
          balance: number | null
          created_at: string
          household_id: string
          id: string
          name: string
          owner_id: string | null
          updated_at: string
        }
        Insert: {
          acted_by_admin_id?: string | null
          balance?: number | null
          created_at?: string
          household_id: string
          id?: string
          name: string
          owner_id?: string | null
          updated_at?: string
        }
        Update: {
          acted_by_admin_id?: string | null
          balance?: number | null
          created_at?: string
          household_id?: string
          id?: string
          name?: string
          owner_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallets_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallets_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      calculate_invoice_date: {
        Args: {
          _date: string
          _payment_method_id: string
          _payment_method_type: Database["public"]["Enums"]["payment_method_type"]
        }
        Returns: string
      }
      can_transact_payment_method: {
        Args: {
          _payment_method_id: string
          _payment_method_type: Database["public"]["Enums"]["payment_method_type"]
          _user_id: string
        }
        Returns: boolean
      }
      can_view_payment_method: {
        Args: {
          _payment_method_id: string
          _payment_method_type: Database["public"]["Enums"]["payment_method_type"]
          _user_id: string
        }
        Returns: boolean
      }
      get_user_email: { Args: { _user_id: string }; Returns: string }
      get_user_household_id: { Args: { _user_id: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_child: { Args: { _user_id: string }; Returns: boolean }
      is_parent_or_admin: { Args: { _user_id: string }; Returns: boolean }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
      recalculate_card_invoices: {
        Args: { _card_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "member" | "parent" | "child"
      category_type: "income" | "expense"
      payment_method_type: "bank_account" | "credit_card" | "wallet"
      plan_tier: "free" | "pro" | "master" | "essential" | "direct" | "private"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "member", "parent", "child"],
      category_type: ["income", "expense"],
      payment_method_type: ["bank_account", "credit_card", "wallet"],
      plan_tier: ["free", "pro", "master", "essential", "direct", "private"],
    },
  },
} as const
