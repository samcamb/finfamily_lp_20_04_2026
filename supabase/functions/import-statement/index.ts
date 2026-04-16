import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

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

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    console.log("import-statement called", {
      hasAuth: !!authHeader,
      method: req.method,
    });

    if (!authHeader?.startsWith("Bearer ")) {
      return jsonResponse({ error: "Não autenticado. Faça login novamente." }, 200);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userErr } = await supabase.auth.getUser(token);
    if (userErr || !userData?.user) {
      console.error("auth.getUser failed:", userErr?.message);
      return jsonResponse({ error: "Sessão inválida. Faça login novamente." }, 200);
    }
    console.log("auth ok user:", userData.user.id);

    let body: any;
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ error: "Body inválido (JSON esperado)." }, 200);
    }

    const { rawText, fileBase64, fileMime, preParsedJson, accountName } = body || {};
    console.log("body keys:", Object.keys(body || {}), {
      hasRaw: !!rawText,
      hasFile: !!fileBase64,
      hasJson: Array.isArray(preParsedJson),
      preParsedLen: Array.isArray(preParsedJson) ? preParsedJson.length : 0,
    });

    // Caso 1: JSON já parseado pelo agente externo
    if (preParsedJson && Array.isArray(preParsedJson)) {
      const { txs, errors } = normalizeExternalJson(preParsedJson);
      if (errors.length > 0 && txs.length === 0) {
        return jsonResponse({ error: `Nenhuma transação válida. Problemas: ${errors.slice(0, 3).join("; ")}` }, 200);
      }
      return jsonResponse({ transactions: txs, parsed_count: txs.length, validation_warnings: errors });
    }

    if (!rawText && !fileBase64) {
      return jsonResponse({ error: "Forneça rawText, fileBase64 ou preParsedJson" }, 200);
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return jsonResponse({ error: "LOVABLE_API_KEY não configurado" }, 200);
    }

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
      return jsonResponse({ error: "Limite de requisições excedido. Tente novamente em alguns instantes." }, 200);
    }
    if (aiResponse.status === 402) {
      return jsonResponse({ error: "Créditos da IA esgotados. Adicione créditos em Settings → Workspace → Usage." }, 200);
    }
    if (!aiResponse.ok) {
      const errText = await aiResponse.text();
      console.error("AI gateway error:", aiResponse.status, errText);
      return jsonResponse({ error: "Falha na análise pela IA" }, 200);
    }

    const aiData = await aiResponse.json();
    const toolCall = aiData?.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) {
      return jsonResponse({ error: "IA não retornou estrutura esperada" }, 200);
    }

    const parsed = JSON.parse(toolCall.function.arguments);
    const { txs } = normalizeExternalJson(parsed.transactions || []);

    return jsonResponse({ transactions: txs, parsed_count: txs.length });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Erro desconhecido";
    console.error("import-statement error:", msg, e);
    return jsonResponse({ error: msg }, 200);
  }
});

function normalizeExternalJson(arr: any[]): { txs: ParsedTx[]; errors: string[] } {
  const txs: ParsedTx[] = [];
  const errors: string[] = [];
  arr.forEach((t: any, idx: number) => {
    if (!t || typeof t !== "object") {
      errors.push(`Linha ${idx + 1}: item inválido`);
      return;
    }
    const amount = Math.abs(Number(t.amount));
    if (!isFinite(amount) || amount <= 0) {
      errors.push(`Linha ${idx + 1}: valor inválido`);
      return;
    }
    const date = String(t.date || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      errors.push(`Linha ${idx + 1}: data inválida "${t.date}"`);
      return;
    }
    const type: "income" | "expense" | "transfer" =
      t.type === "income" ? "income" : t.type === "transfer" ? "transfer" : "expense";
    txs.push({
      amount,
      description: String(t.description || "").trim() || "(sem descrição)",
      categoryName: String(t.categoryName || "Outras despesas").trim(),
      type,
      date,
      installment_total: t.installment_total ? Number(t.installment_total) : null,
      is_paid: typeof t.is_paid === "boolean" ? t.is_paid : true,
    });
  });
  return { txs, errors };
}
