import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SYSTEM_PROMPT = `Você é um Engenheiro de Dados e Especialista Financeiro. Sua função é ler extratos bancários, faturas de cartão de crédito ou comprovantes (em imagem, PDF ou texto bruto) e converter todos os lançamentos em uma matriz JSON estruturada e padronizada para importação em massa.

REGRAS DE CATEGORIZAÇÃO:
Você deve analisar a descrição e o valor de cada transação, identificar se é uma Entrada de dinheiro (Receita) ou Saída de dinheiro (Despesa), e classificá-la estritamente em UMA destas categorias abaixo (não crie categorias novas):

CATEGORIAS DE DESPESAS (Saídas de dinheiro):
1. Fixas
2. Alimentação
3. Emergências
4. Lazer
5. Transporte
6. Investimentos
7. Wish List
8. Outras despesas

CATEGORIAS DE RECEITAS (Entradas de dinheiro):
1. Salário
2. Empréstimos
3. Investimentos
4. Outras receitas

REGRAS DE EXTRAÇÃO:
1. Retorne EXCLUSIVAMENTE via tool_call "return_transactions" com um array de transações.
2. amount: número positivo absoluto (ex: 150.50).
3. type: "income" para entradas, "expense" para saídas/compras, "transfer" para transferências identificadas.
4. is_paid: false para faturas de cartão em aberto, true para extratos de débito/conta corrente já processados.
5. date: formato ISO "YYYY-MM-DD". Se omitido o ano, deduza pelo contexto ou use o ano atual.
6. installment_total: integer com total de parcelas se identificado (ex: "01/12" → 12), senão null.`;

interface ParsedTx {
  amount: number;
  description: string;
  categoryName: string;
  type: "income" | "expense" | "transfer";
  date: string;
  installment_total: number | null;
  is_paid: boolean;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claims, error: claimsErr } = await supabase.auth.getClaims(token);
    if (claimsErr || !claims?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const body = await req.json();
    const { rawText, fileBase64, fileMime, preParsedJson, accountName } = body;

    // Caso 1: JSON já parseado pelo agente externo
    if (preParsedJson && Array.isArray(preParsedJson)) {
      const txs = normalizeExternalJson(preParsedJson);
      return new Response(JSON.stringify({ transactions: txs, parsed_count: txs.length }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!rawText && !fileBase64) {
      return new Response(JSON.stringify({ error: "Forneça rawText, fileBase64 ou preParsedJson" }), {
        status: 400,
        headers: corsHeaders,
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "LOVABLE_API_KEY não configurado" }), {
        status: 500,
        headers: corsHeaders,
      });
    }

    // Monta o conteúdo do usuário (texto ou imagem/pdf base64)
    const userContent: any[] = [];
    const accountHint = accountName ? `Conta de destino: "${accountName}".\n\n` : "";

    if (rawText) {
      userContent.push({
        type: "text",
        text: `${accountHint}Extraia todas as transações deste extrato/fatura:\n\n${rawText}`,
      });
    } else if (fileBase64 && fileMime) {
      userContent.push({
        type: "text",
        text: `${accountHint}Extraia todas as transações do documento anexado.`,
      });
      userContent.push({
        type: "image_url",
        image_url: { url: `data:${fileMime};base64,${fileBase64}` },
      });
    }

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-pro",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userContent },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "return_transactions",
              description: "Retorna o array de transações extraídas do documento.",
              parameters: {
                type: "object",
                properties: {
                  transactions: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        amount: { type: "number" },
                        description: { type: "string" },
                        categoryName: {
                          type: "string",
                          enum: [
                            "Fixas",
                            "Alimentação",
                            "Emergências",
                            "Lazer",
                            "Transporte",
                            "Investimentos",
                            "Wish List",
                            "Outras despesas",
                            "Salário",
                            "Empréstimos",
                            "Outras receitas",
                          ],
                        },
                        type: { type: "string", enum: ["income", "expense", "transfer"] },
                        date: { type: "string" },
                        installment_total: { type: ["integer", "null"] },
                        is_paid: { type: "boolean" },
                      },
                      required: ["amount", "description", "categoryName", "type", "date", "is_paid"],
                      additionalProperties: false,
                    },
                  },
                },
                required: ["transactions"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "return_transactions" } },
      }),
    });

    if (aiResponse.status === 429) {
      return new Response(JSON.stringify({ error: "Limite de requisições excedido. Tente novamente em alguns instantes." }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (aiResponse.status === 402) {
      return new Response(JSON.stringify({ error: "Créditos da IA esgotados. Adicione créditos em Settings → Workspace → Usage." }), {
        status: 402,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!aiResponse.ok) {
      const errText = await aiResponse.text();
      console.error("AI gateway error:", aiResponse.status, errText);
      return new Response(JSON.stringify({ error: "Falha na análise pela IA" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiData = await aiResponse.json();
    const toolCall = aiData?.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) {
      return new Response(JSON.stringify({ error: "IA não retornou estrutura esperada" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const parsed = JSON.parse(toolCall.function.arguments);
    const txs: ParsedTx[] = (parsed.transactions || []).map((t: any) => ({
      amount: Number(t.amount) || 0,
      description: String(t.description || ""),
      categoryName: String(t.categoryName || "Outras despesas"),
      type: t.type === "income" ? "income" : t.type === "transfer" ? "transfer" : "expense",
      date: String(t.date),
      installment_total: t.installment_total ? Number(t.installment_total) : null,
      is_paid: typeof t.is_paid === "boolean" ? t.is_paid : true,
    }));

    return new Response(JSON.stringify({ transactions: txs, parsed_count: txs.length }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Erro desconhecido";
    console.error("import-statement error:", msg);
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

function normalizeExternalJson(arr: any[]): ParsedTx[] {
  return arr
    .filter((x) => x && typeof x === "object")
    .map((t: any) => ({
      amount: Math.abs(Number(t.amount) || 0),
      description: String(t.description || ""),
      categoryName: String(t.categoryName || "Outras despesas"),
      type: t.type === "income" ? "income" : t.type === "transfer" ? "transfer" : "expense",
      date: String(t.date || new Date().toISOString().slice(0, 10)),
      installment_total: t.installment_total ? Number(t.installment_total) : null,
      is_paid: typeof t.is_paid === "boolean" ? t.is_paid : true,
    }));
}
