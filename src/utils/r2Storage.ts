import { supabase } from "@/integrations/supabase/client";

const SUPABASE_BUCKET = "application-documents";
export const R2_PREFIX = "r2:";

export interface UploadResult {
  /** Path stored in `application_documents.file_path` (prefixed with `r2:` for Cloudflare R2). */
  filePath: string;
  /** Ready-to-use view/download URL (signed R2 URL or Supabase public URL). */
  url: string;
  provider: "r2" | "supabase";
}

export const isR2Path = (path: string | null | undefined): boolean =>
  typeof path === "string" && path.startsWith(R2_PREFIX);

/**
 * Uploads an image, document, or generated PDF to Cloudflare R2 via the `r2-storage`
 * Supabase Edge Function (keeping R2 API keys strictly server-side).
 */
export async function uploadDocumentToStorage(
  objectPath: string,
  file: Blob,
  contentType?: string
): Promise<UploadResult> {
  const formData = new FormData();
  formData.append("path", objectPath);
  formData.append("file", file);
  if (contentType || file.type) {
    formData.append("contentType", contentType || file.type);
  }

  const { data, error } = await supabase.functions.invoke("r2-storage", {
    body: formData,
  });

  if (error) {
    throw new Error(error.message || "Failed to upload file to Cloudflare R2");
  }

  if (!data?.path || !data?.url) {
    throw new Error(data?.error || "Invalid response from R2 storage service");
  }

  return {
    filePath: data.path,
    url: data.url,
    provider: "r2",
  };
}

/**
 * Resolves display/download URLs for a batch of stored `file_path` strings.
 * - Paths prefixed with `r2:` are presigned via `r2-storage` in a single batch call.
 * - Legacy Supabase Storage paths resolve immediately via `application-documents` fallback.
 */
export async function resolveDocumentUrls(
  paths: string[],
  expiresIn = 3600
): Promise<Record<string, string>> {
  const uniquePaths = Array.from(new Set(paths.filter(Boolean)));
  const resolved: Record<string, string> = {};

  const r2Paths = uniquePaths.filter((p) => isR2Path(p));
  const legacyPaths = uniquePaths.filter((p) => !isR2Path(p));

  for (const path of legacyPaths) {
    try {
      const { data } = supabase.storage.from(SUPABASE_BUCKET).getPublicUrl(path);
      if (data?.publicUrl) {
        resolved[path] = data.publicUrl;
      }
    } catch {
      // Ignore invalid legacy paths
    }
  }

  if (r2Paths.length > 0) {
    const { data, error } = await supabase.functions.invoke("r2-storage", {
      body: {
        action: "sign_urls",
        paths: r2Paths,
        expiresIn,
      },
    });

    if (!error && data?.urls && typeof data.urls === "object") {
      Object.assign(resolved, data.urls);
    }
  }

  return resolved;
}

export interface StudentVaultDocument {
  id: string;
  document_type: string;
  file_name: string;
  created_at: string;
  url: string | null;
  provider: "r2" | "supabase";
}

/**
 * Fetches verified student document metadata and signed view URLs via `r2-storage`.
 */
export async function fetchStudentVaultDocuments(
  studentId: string,
  contactNumber: string
): Promise<StudentVaultDocument[]> {
  const { data, error } = await supabase.functions.invoke("r2-storage", {
    body: {
      action: "sign_student_urls",
      studentId,
      contactNumber,
    },
  });

  if (error) {
    throw new Error(error.message || "Could not load student documents");
  }

  return Array.isArray(data?.documents) ? data.documents : [];
}

export interface DynamicAchiever {
  id: string;
  student_name: string;
  exam_name: string;
  rank_or_score: string | null;
  year: number | null;
  image_path: string;
  image_url: string;
  created_at: string;
}

/**
 * Fetches publicly visible achiever gallery records with signed Cloudflare R2 photo URLs.
 */
export async function fetchPublicAchievers(): Promise<DynamicAchiever[]> {
  const { data, error } = await supabase.functions.invoke("r2-storage", {
    body: { action: "sign_public_achievers" },
  });

  if (error || !Array.isArray(data?.achievers)) {
    return [];
  }

  return data.achievers;
}

/**
 * Deletes an R2 object (Admin/Staff only).
 */
export async function deleteR2Object(path: string): Promise<void> {
  if (!isR2Path(path)) return;
  await supabase.functions.invoke("r2-storage", {
    body: { action: "delete", path },
  });
}
