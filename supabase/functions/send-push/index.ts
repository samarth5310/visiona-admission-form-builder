import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const base64UrlEncode = (input: Uint8Array | string): string => {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

async function importPkcs8Key(pem: string): Promise<CryptoKey> {
  const normalized = pem.replace(/\\n/g, "\n");
  const base64 = normalized
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");

  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }

  return crypto.subtle.importKey(
    "pkcs8",
    bytes.buffer,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
}

async function getFcmAccessToken(): Promise<{ token: string; projectId: string } | null> {
  const projectId = Deno.env.get("FCM_PROJECT_ID")?.trim();
  const clientEmail = Deno.env.get("FCM_CLIENT_EMAIL")?.trim();
  const privateKeyPem = Deno.env.get("FCM_PRIVATE_KEY")?.trim();

  if (!projectId || !clientEmail || !privateKeyPem) {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: clientEmail,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      exp: now + 3600,
      iat: now,
    })
  );

  const unsignedJwt = `${header}.${claim}`;
  const key = await importPkcs8Key(privateKeyPem);
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(unsignedJwt)
  );
  const jwt = `${unsignedJwt}.${base64UrlEncode(new Uint8Array(signature))}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`Google OAuth token exchange failed: ${errText}`);
  }

  const tokenJson = await tokenRes.json();
  return { token: tokenJson.access_token as string, projectId };
}

async function sendFcmMessages(
  supabaseAdmin: ReturnType<typeof createClient>,
  tokens: string[],
  title: string,
  body: string,
  dataPayload: Record<string, string> = {}
): Promise<{ sent: number; failed: number }> {
  if (tokens.length === 0) return { sent: 0, failed: 0 };

  const fcmAuth = await getFcmAccessToken();
  if (!fcmAuth) {
    return { sent: 0, failed: tokens.length };
  }

  const uniqueTokens = Array.from(new Set(tokens.filter(Boolean)));
  let sent = 0;
  let failed = 0;
  const staleTokens: string[] = [];

  for (const deviceToken of uniqueTokens) {
    const res = await fetch(
      `https://fcm.googleapis.com/v1/projects/${fcmAuth.projectId}/messages:send`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${fcmAuth.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: {
            token: deviceToken,
            notification: { title, body },
            data: dataPayload,
            android: {
              priority: "high",
              notification: {
                sound: "default",
                channel_id: "default",
              },
            },
          },
        }),
      }
    );

    if (res.ok) {
      sent += 1;
    } else {
      failed += 1;
      const errBody = await res.text();
      if (errBody.includes("UNREGISTERED") || errBody.includes("NOT_FOUND")) {
        staleTokens.push(deviceToken);
      }
    }
  }

  if (staleTokens.length > 0) {
    await supabaseAdmin
      .from("device_push_tokens")
      .delete()
      .in("token", staleTokens);
  }

  return { sent, failed };
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: "Supabase service environment missing" }, 500);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

  try {
    const authHeader = req.headers.get("Authorization") || "";
    let isAuthorizedStaff = false;

    if (authHeader.startsWith("Bearer ") && anonKey) {
      const userClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: role } = await userClient.rpc("get_staff_role");
      if (role === "admin" || role === "teacher") {
        isAuthorizedStaff = true;
      }
    }

    const cronSecret = Deno.env.get("CRON_SECRET");
    const reqCronSecret = req.headers.get("x-cron-secret");
    const isCronAuthorized = Boolean(cronSecret && reqCronSecret === cronSecret);

    if (!isAuthorizedStaff && !isCronAuthorized) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const payload = await req.json();
    const action = String(payload?.action || "notify");

    if (action === "notify") {
      const title = String(payload?.title || "Visiona Education Academy");
      const body = String(payload?.body || "").trim();
      const targetRole = String(payload?.targetRole || "student");
      const targetClass = payload?.targetClass ? String(payload.targetClass) : null;
      const studentId = payload?.studentId ? String(payload.studentId) : null;
      const studentIds = Array.isArray(payload?.studentIds)
        ? payload.studentIds.map((id: unknown) => String(id))
        : null;
      const dataPayload: Record<string, string> =
        payload?.data && typeof payload.data === "object" ? payload.data : {};

      if (!body) {
        return jsonResponse({ error: "Notification body is required" }, 400);
      }

      let query = supabaseAdmin
        .from("device_push_tokens")
        .select("token")
        .eq("role", targetRole);

      if (studentId) {
        query = query.eq("student_id", studentId);
      } else if (studentIds && studentIds.length > 0) {
        query = query.in("student_id", studentIds);
      } else if (targetClass && targetClass !== "All") {
        query = query.eq("student_class", targetClass);
      }

      const { data: rows, error } = await query;
      if (error) {
        return jsonResponse({ error: error.message }, 500);
      }

      const tokens = (rows || []).map((r: { token: string }) => r.token);
      const result = await sendFcmMessages(supabaseAdmin, tokens, title, body, dataPayload);
      return jsonResponse({ ok: true, targetedTokens: tokens.length, ...result });
    }

    if (action === "process_due_installments") {
      const today = new Date().toISOString().split("T")[0];
      const upcomingDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split("T")[0];
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

      // 1. Mark past-due pending installments as overdue
      const { data: overdueUpdated } = await supabaseAdmin
        .from("fee_installments")
        .update({ status: "overdue", updated_at: new Date().toISOString() })
        .eq("status", "pending")
        .lt("due_date", today)
        .select("id");

      // 2. Find due-soon (<= 3 days) or overdue installments not reminded in last 24h
      const { data: dueList, error: dueErr } = await supabaseAdmin
        .from("fee_installments")
        .select("id, application_id, title, amount_due, paid_amount, due_date, status, last_reminded_at")
        .in("status", ["pending", "overdue"])
        .lte("due_date", upcomingDate)
        .or(`last_reminded_at.is.null,last_reminded_at.lt.${oneDayAgo}`);

      if (dueErr) {
        return jsonResponse({ error: dueErr.message }, 500);
      }

      let remindedCount = 0;
      let totalPushSent = 0;

      for (const inst of dueList || []) {
        const remaining = Math.max(0, Number(inst.amount_due) - Number(inst.paid_amount || 0));
        if (remaining <= 0) continue;

        const isOverdue = inst.due_date < today;
        const pushTitle = isOverdue ? "Overdue Fee Installment" : "Upcoming Fee Installment";
        const pushBody = `${inst.title}: ₹${remaining.toLocaleString("en-IN")} is ${
          isOverdue ? "overdue since" : "due on"
        } ${inst.due_date}.`;

        // Insert in-app student notification
        await supabaseAdmin.from("notifications").insert({
          message: pushBody,
          filter_type: "student",
          filter_value: inst.application_id,
          sender_id: "fee-scheduler",
        });

        // Send FCM push if student has registered device token(s)
        const { data: tokenRows } = await supabaseAdmin
          .from("device_push_tokens")
          .select("token")
          .eq("student_id", inst.application_id);

        const tokens = (tokenRows || []).map((t: { token: string }) => t.token);
        if (tokens.length > 0) {
          const pushRes = await sendFcmMessages(supabaseAdmin, tokens, pushTitle, pushBody, {
            type: "fee_installment",
            installment_id: inst.id,
          });
          totalPushSent += pushRes.sent;
        }

        await supabaseAdmin
          .from("fee_installments")
          .update({ last_reminded_at: new Date().toISOString() })
          .eq("id", inst.id);

        remindedCount += 1;
      }

      return jsonResponse({
        ok: true,
        updatedOverdue: overdueUpdated?.length || 0,
        remindedCount,
        pushSent: totalPushSent,
      });
    }

    return jsonResponse({ error: "Unsupported action" }, 400);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Internal error" },
      500
    );
  }
});
