import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.50.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10MB max per object

const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256Hex(data: Uint8Array | string): Promise<string> {
  const bytes = typeof data === "string" ? encoder.encode(data) : data;
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return toHex(hash);
}

async function hmacSha256(key: ArrayBuffer | Uint8Array, message: string): Promise<ArrayBuffer> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(message));
}

async function getSignatureKey(
  secretAccessKey: string,
  dateStamp: string,
  region: string,
  service: string
): Promise<ArrayBuffer> {
  const kDate = await hmacSha256(encoder.encode("AWS4" + secretAccessKey), dateStamp);
  const kRegion = await hmacSha256(kDate, region);
  const kService = await hmacSha256(kRegion, service);
  return await hmacSha256(kService, "aws4_request");
}

function getAmzTimestamps(now: Date = new Date()) {
  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return {
    amzDate: iso, // YYYYMMDDTHHMMSSZ
    dateStamp: iso.slice(0, 8), // YYYYMMDD
  };
}

function strictUriEncode(str: string): string {
  return encodeURIComponent(str).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function encodeObjectKey(key: string): string {
  return key
    .split("/")
    .map((segment) => strictUriEncode(segment))
    .join("/");
}

function sanitizeObjectPath(rawPath: string): string | null {
  const trimmed = rawPath.trim().replace(/^\/+/, "").replace(/^r2:/, "");
  if (!trimmed || trimmed.length > 260 || trimmed.includes("..") || trimmed.includes("\\")) {
    return null;
  }
  const safeSegments = trimmed
    .split("/")
    .filter(Boolean)
    .map((seg) => seg.replace(/[^a-zA-Z0-9._-]/g, "_"));
  if (safeSegments.length === 0) return null;
  return safeSegments.join("/");
}

function isPubliclyAllowedUploadPath(path: string): boolean {
  // Public admission applicants may upload their application PDF or student photo / other doc
  if (path.startsWith("applications/") && path.toLowerCase().endsWith(".pdf")) {
    return true;
  }
  if (/^[^/]+\/(student_photo|other_document)_[^/]+$/.test(path)) {
    return true;
  }
  return false;
}

interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicBaseUrl?: string;
}

function getR2Config(): R2Config {
  const accountId = Deno.env.get("R2_ACCOUNT_ID")?.trim();
  const accessKeyId = Deno.env.get("R2_ACCESS_KEY_ID")?.trim();
  const secretAccessKey = Deno.env.get("R2_SECRET_ACCESS_KEY")?.trim();
  const bucketName = Deno.env.get("R2_BUCKET_NAME")?.trim();
  const publicBaseUrl = Deno.env.get("R2_PUBLIC_URL")?.trim().replace(/\/+$/, "");

  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
    throw new Error("Missing Cloudflare R2 server secrets.");
  }

  return { accountId, accessKeyId, secretAccessKey, bucketName, publicBaseUrl };
}

async function putObjectToR2(
  cfg: R2Config,
  key: string,
  bytes: Uint8Array,
  contentType: string
) {
  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const canonicalUri = `/${cfg.bucketName}/${encodeObjectKey(key)}`;
  const { amzDate, dateStamp } = getAmzTimestamps();
  const payloadHash = await sha256Hex(bytes);

  const canonicalHeaders =
    `content-type:${contentType}\n` +
    `host:${host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;

  const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";
  const canonicalRequest = [
    "PUT",
    canonicalUri,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join("\n");

  const signingKey = await getSignatureKey(cfg.secretAccessKey, dateStamp, "auto", "s3");
  const signature = toHex(await hmacSha256(signingKey, stringToSign));

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const res = await fetch(`https://${host}${canonicalUri}`, {
    method: "PUT",
    headers: {
      "Content-Type": contentType,
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": amzDate,
      Authorization: authorization,
    },
    body: bytes,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`R2 upload failed (${res.status}): ${errText}`);
  }
}

async function deleteObjectFromR2(cfg: R2Config, key: string) {
  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const canonicalUri = `/${cfg.bucketName}/${encodeObjectKey(key)}`;
  const { amzDate, dateStamp } = getAmzTimestamps();
  const payloadHash = await sha256Hex("");

  const canonicalHeaders =
    `host:${host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;

  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
  const canonicalRequest = [
    "DELETE",
    canonicalUri,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join("\n");

  const signingKey = await getSignatureKey(cfg.secretAccessKey, dateStamp, "auto", "s3");
  const signature = toHex(await hmacSha256(signingKey, stringToSign));

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const res = await fetch(`https://${host}${canonicalUri}`, {
    method: "DELETE",
    headers: {
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": amzDate,
      Authorization: authorization,
    },
  });

  if (!res.ok && res.status !== 404) {
    const errText = await res.text();
    throw new Error(`R2 delete failed (${res.status}): ${errText}`);
  }
}

async function createPresignedGetUrl(
  cfg: R2Config,
  key: string,
  expiresInSeconds = 3600
): Promise<string> {
  if (cfg.publicBaseUrl) {
    return `${cfg.publicBaseUrl}/${encodeObjectKey(key)}`;
  }

  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const canonicalUri = `/${cfg.bucketName}/${encodeObjectKey(key)}`;
  const { amzDate, dateStamp } = getAmzTimestamps();
  const expires = Math.min(Math.max(Math.floor(expiresInSeconds), 60), 604800);
  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;

  const queryParams: [string, string][] = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${cfg.accessKeyId}/${credentialScope}`],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(expires)],
    ["X-Amz-SignedHeaders", "host"],
  ];

  const canonicalQuery = queryParams
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");

  const canonicalRequest = [
    "GET",
    canonicalUri,
    canonicalQuery,
    `host:${host}\n`,
    "host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join("\n");

  const signingKey = await getSignatureKey(cfg.secretAccessKey, dateStamp, "auto", "s3");
  const signature = toHex(await hmacSha256(signingKey, stringToSign));

  return `https://${host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

async function verifyAdminCaller(req: Request): Promise<boolean> {
  const authHeader = req.headers.get("authorization") || req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return false;

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !(serviceKey || anonKey)) return false;

  const client = createClient(supabaseUrl, serviceKey || anonKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const jwt = authHeader.slice("Bearer ".length).trim();
  const { data: userData, error: userErr } = await client.auth.getUser(jwt);
  if (userErr || !userData?.user) return false;

  const user = userData.user;
  const userClient = serviceKey
    ? client
    : createClient(supabaseUrl, anonKey!, {
        global: { headers: { Authorization: authHeader } },
        auth: { persistSession: false, autoRefreshToken: false },
      });

  const { data: adminRows } = await userClient
    .from("authorized_users")
    .select("id, role")
    .eq("id", user.id)
    .in("role", ["admin", "teacher"])
    .limit(1);

  if (adminRows && adminRows.length > 0) return true;

  if (user.email) {
    const { data: rpcIsAdmin } = await userClient.rpc("is_admin_user");
    if (rpcIsAdmin === true) return true;
  }

  return false;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const cfg = getR2Config();
    const contentTypeHeader = req.headers.get("content-type") || "";

    if (contentTypeHeader.includes("multipart/form-data")) {
      const formData = await req.formData();
      const rawPath = formData.get("path");
      const fileEntry = formData.get("file");

      if (typeof rawPath !== "string" || !(fileEntry instanceof Blob)) {
        return new Response(JSON.stringify({ error: "Missing path or file in upload payload." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const key = sanitizeObjectPath(rawPath);
      if (!key) {
        return new Response(JSON.stringify({ error: "Invalid storage path." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (!isPubliclyAllowedUploadPath(key)) {
        const isAdmin = await verifyAdminCaller(req);
        if (!isAdmin) {
          return new Response(JSON.stringify({ error: "Admin authorization required for this upload." }), {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
      }

      const bytes = new Uint8Array(await fileEntry.arrayBuffer());
      if (bytes.byteLength === 0 || bytes.byteLength > MAX_UPLOAD_BYTES) {
        return new Response(JSON.stringify({ error: "File must be between 1 byte and 10MB." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const fileContentType =
        (typeof formData.get("contentType") === "string" && String(formData.get("contentType"))) ||
        fileEntry.type ||
        "application/octet-stream";

      await putObjectToR2(cfg, key, bytes, fileContentType);

      const urlExpires = key.startsWith("applications/") ? 604800 : 3600;
      const url = await createPresignedGetUrl(cfg, key, urlExpires);

      return new Response(
        JSON.stringify({
          path: `r2:${key}`,
          key,
          url,
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const body = await req.json();
    const action = body?.action;

    if (action === "sign_urls") {
      const isAdmin = await verifyAdminCaller(req);
      if (!isAdmin) {
        return new Response(JSON.stringify({ error: "Admin authorization required." }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const rawPaths: unknown = body?.paths;
      if (!Array.isArray(rawPaths)) {
        return new Response(JSON.stringify({ error: "paths array is required." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const expiresIn = typeof body?.expiresIn === "number" ? body.expiresIn : 3600;
      const urls: Record<string, string> = {};

      await Promise.all(
        rawPaths.slice(0, 200).map(async (raw) => {
          if (typeof raw !== "string") return;
          const clean = sanitizeObjectPath(raw);
          if (!clean) return;
          urls[raw] = await createPresignedGetUrl(cfg, clean, expiresIn);
        })
      );

      return new Response(JSON.stringify({ urls }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "sign_public_achievers") {
      const supabaseUrl = Deno.env.get("SUPABASE_URL");
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      if (!supabaseUrl || !serviceKey) {
        return new Response(JSON.stringify({ achievers: [] }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const adminClient = createClient(supabaseUrl, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      const { data: rows, error: err } = await adminClient
        .from("achievers")
        .select("id, student_name, exam_name, rank_or_score, year, image_path, created_at")
        .order("year", { ascending: false })
        .order("created_at", { ascending: false });

      if (err) {
        return new Response(JSON.stringify({ achievers: [] }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const achievers = await Promise.all(
        (rows || []).map(async (row) => {
          const isR2 = typeof row.image_path === "string" && row.image_path.startsWith("r2:");
          let imageUrl = "";
          if (isR2) {
            const clean = sanitizeObjectPath(row.image_path);
            if (clean) imageUrl = await createPresignedGetUrl(cfg, clean, 3600);
          } else {
            imageUrl = row.image_path || "";
          }
          return {
            ...row,
            image_url: imageUrl,
          };
        })
      );

      return new Response(JSON.stringify({ achievers }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "sign_student_urls") {
      const studentId = typeof body?.studentId === "string" ? body.studentId.trim() : "";
      const rawPhone = typeof body?.contactNumber === "string" ? body.contactNumber : "";
      const cleanPhone = rawPhone.replace(/\D/g, "").slice(-10);

      if (!studentId || cleanPhone.length < 10) {
        return new Response(JSON.stringify({ error: "Valid student credentials required." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const supabaseUrl = Deno.env.get("SUPABASE_URL");
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      if (!supabaseUrl || !serviceKey) {
        return new Response(JSON.stringify({ error: "Server configuration error." }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const adminClient = createClient(supabaseUrl, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      const { data: studentRow, error: studentErr } = await adminClient
        .from("applications")
        .select("id, contact_number, second_contact_number")
        .eq("id", studentId)
        .maybeSingle();

      const p1 = (studentRow?.contact_number || "").replace(/\D/g, "").slice(-10);
      const p2 = (studentRow?.second_contact_number || "").replace(/\D/g, "").slice(-10);

      if (studentErr || !studentRow || (p1 !== cleanPhone && p2 !== cleanPhone)) {
        return new Response(JSON.stringify({ error: "Student verification failed." }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: docRows, error: docErr } = await adminClient
        .from("application_documents")
        .select("id, document_type, file_name, file_path, created_at")
        .eq("application_id", studentId)
        .order("created_at", { ascending: false });

      if (docErr) {
        return new Response(JSON.stringify({ error: docErr.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const documents = await Promise.all(
        (docRows || []).map(async (doc) => {
          const isR2 = typeof doc.file_path === "string" && doc.file_path.startsWith("r2:");
          let url: string | null = null;
          if (isR2) {
            const clean = sanitizeObjectPath(doc.file_path);
            if (clean) url = await createPresignedGetUrl(cfg, clean, 3600);
          } else if (doc.file_path) {
            url = `${supabaseUrl}/storage/v1/object/public/application-documents/${encodeObjectKey(
              doc.file_path.replace(/^\/+/, "")
            )}`;
          }

          return {
            id: doc.id,
            document_type: doc.document_type,
            file_name: doc.file_name,
            created_at: doc.created_at,
            url,
            provider: isR2 ? "r2" : "supabase",
          };
        })
      );

      return new Response(JSON.stringify({ documents }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "delete") {
      const isAdmin = await verifyAdminCaller(req);
      if (!isAdmin) {
        return new Response(JSON.stringify({ error: "Admin authorization required." }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const key = typeof body?.path === "string" ? sanitizeObjectPath(body.path) : null;
      if (!key) {
        return new Response(JSON.stringify({ error: "Invalid path." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      await deleteObjectFromR2(cfg, key);
      return new Response(JSON.stringify({ deleted: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Unsupported action." }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("r2-storage error:", err);
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : "R2 storage error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
