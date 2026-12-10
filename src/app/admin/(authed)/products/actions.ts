"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { getSupabaseAdmin, MEDIA_BUCKET } from "@/lib/supabase";
import { normalizeUploadedImage } from "@/lib/imageUpload";
import type { Availability, PersonalizationOption } from "@/data/products";

/**
 * Server Actions must return expected errors as values, not throw them —
 * Next.js redacts a thrown error's message in production builds (it only
 * ever reaches the client as a generic digest), which would turn every
 * "Supabase isn't configured" or "upload failed" message into an opaque
 * error. See node_modules/next/dist/docs/.../error-handling.md
 * ("Handling expected errors" — "avoid using try/catch blocks and throw
 * errors. Instead, model expected errors as return values").
 */
export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

function getList(formData: FormData, name: string): string[] {
  return formData
    .getAll(name)
    .map((v) => String(v))
    .filter(Boolean);
}

// Supabase's client wraps a failed network request (e.g. an unreachable
// SUPABASE_URL) into a `{ error }` return value with a raw, English,
// low-level message ("TypeError: fetch failed") rather than throwing —
// so it never reaches our try/catch below. This keeps the admin UI's
// error text consistently in Russian either way.
function dbErrorMessage(action: string, message: string): string {
  return `Не удалось ${action}: ${message}`;
}

export async function saveProduct(
  _prevState: ActionResult<{ id: string }> | null,
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return {
      ok: false,
      error:
        "Supabase не настроен. Добавьте SUPABASE_URL и SUPABASE_SERVICE_ROLE_KEY в переменные окружения (см. README.md).",
    };
  }

  try {
    const id = String(formData.get("id") || "").trim();
    const existingImages = getList(formData, "existingImages");
    const newFiles = formData
      .getAll("newImages")
      .filter((f): f is File => f instanceof File && f.size > 0);

    const uploaded: string[] = [];
    for (const file of newFiles) {
      let normalized;
      try {
        normalized = await normalizeUploadedImage(file);
      } catch (conversionError) {
        return {
          ok: false,
          error: `Не удалось обработать фото «${file.name}»: ${
            conversionError instanceof Error ? conversionError.message : String(conversionError)
          }. Попробуйте другой файл.`,
        };
      }
      const path = `products/${randomUUID()}.${normalized.extension}`;
      const { error: uploadError } = await supabase.storage
        .from(MEDIA_BUCKET)
        .upload(path, normalized.buffer, { contentType: normalized.contentType, upsert: false });
      if (uploadError) {
        return {
          ok: false,
          error: `Не удалось загрузить фото «${file.name}»: ${uploadError.message}. Проверьте, что в Supabase создан публичный бакет "media" (см. supabase/schema.sql).`,
        };
      }
      const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
      uploaded.push(data.publicUrl);
    }

    const images = [...existingImages, ...uploaded];

    const slug = String(formData.get("slug") || "").trim().toLowerCase();
    if (!slug) {
      return { ok: false, error: "Укажите slug — короткий идентификатор для адреса страницы товара." };
    }
    if (!/^[a-z0-9-]+$/.test(slug)) {
      return {
        ok: false,
        error: "Slug может содержать только латинские буквы, цифры и дефис, например: pearl-ring.",
      };
    }

    const salePriceRaw = String(formData.get("salePrice") || "").trim();

    const row = {
      slug,
      piece_number: String(formData.get("pieceNumber") || "").trim(),
      price: Math.max(0, Number(formData.get("price") || 0)),
      sale_price: salePriceRaw ? Math.max(0, Number(salePriceRaw)) : null,
      availability: String(formData.get("availability") || "in_stock") as Availability,
      personalization: getList(formData, "personalization") as PersonalizationOption[],
      bestseller: formData.get("bestseller") === "on",
      badges: getList(formData, "badges"),
      albums: getList(formData, "albums"),
      images,
      name_ru: String(formData.get("nameRu") || "").trim(),
      name_en: String(formData.get("nameEn") || "").trim(),
      description_ru: String(formData.get("descriptionRu") || "").trim(),
      description_en: String(formData.get("descriptionEn") || "").trim(),
      materials_ru: String(formData.get("materialsRu") || "").trim(),
      materials_en: String(formData.get("materialsEn") || "").trim(),
      size_ru: String(formData.get("sizeRu") || "").trim(),
      size_en: String(formData.get("sizeEn") || "").trim(),
    };

    if (id) {
      const { error } = await supabase.from("products").update(row).eq("id", id);
      if (error) return { ok: false, error: dbErrorMessage("сохранить товар", error.message) };
      revalidatePath("/admin/products");
      return { ok: true, data: { id } };
    }

    // New products appear first in the catalog — see /admin/products
    // ("Порядок"), where sort_order ascending decides display order.
    const { data: minRow } = await supabase
      .from("products")
      .select("sort_order")
      .order("sort_order", { ascending: true })
      .limit(1)
      .maybeSingle();
    const sortOrder = minRow ? (minRow as { sort_order: number }).sort_order - 1 : 0;

    let { data, error } = await supabase
      .from("products")
      .insert({ ...row, sort_order: sortOrder })
      .select("id")
      .single();

    if (error?.code === "42703") {
      // sort_order column doesn't exist yet (the one-time migration in
      // supabase/schema.sql hasn't been run) — still let the admin create
      // the product, just without a position to set.
      ({ data, error } = await supabase.from("products").insert(row).select("id").single());
    }

    if (error || !data) {
      return {
        ok: false,
        error: dbErrorMessage("сохранить товар", error?.message ?? "неизвестная ошибка"),
      };
    }
    revalidatePath("/admin/products");
    return { ok: true, data: { id: data.id as string } };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Не удалось сохранить товар: ${err.message}`
          : "Не удалось сохранить товар. Проверьте подключение к Supabase.",
    };
  }
}

/** Updates only a product's display order — the "Порядок" field on /admin/products. */
export async function updateProductOrder(
  _prevState: ActionResult<null> | null,
  formData: FormData
): Promise<ActionResult<null>> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return {
      ok: false,
      error:
        "Supabase не настроен. Добавьте SUPABASE_URL и SUPABASE_SERVICE_ROLE_KEY в переменные окружения (см. README.md).",
    };
  }

  const id = String(formData.get("id") || "").trim();
  if (!id) return { ok: false, error: "Не указан идентификатор товара." };
  const sortOrder = Math.trunc(Number(formData.get("sortOrder") || 0));

  try {
    const { error } = await supabase
      .from("products")
      .update({ sort_order: sortOrder })
      .eq("id", id);
    if (error?.code === "42703") {
      // The one-time Supabase migration in supabase/schema.sql (the
      // sort_order block) hasn't been run against this database yet —
      // ordering genuinely can't be saved until it is.
      return {
        ok: false,
        error:
          "В базе Supabase ещё нет колонки sort_order — выполните одноразовую SQL-миграцию из supabase/schema.sql (раздел про sort_order) в SQL Editor вашего проекта Supabase, затем повторите попытку.",
      };
    }
    if (error) return { ok: false, error: dbErrorMessage("изменить порядок товара", error.message) };
    revalidatePath("/admin/products");
    revalidatePath("/[locale]", "layout");
    return { ok: true, data: null };
  } catch (err) {
    return {
      ok: false,
      error: dbErrorMessage(
        "изменить порядок товара",
        err instanceof Error ? err.message : String(err)
      ),
    };
  }
}

export async function deleteProduct(
  _prevState: ActionResult<null> | null,
  formData: FormData
): Promise<ActionResult<null>> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return {
      ok: false,
      error:
        "Supabase не настроен. Добавьте SUPABASE_URL и SUPABASE_SERVICE_ROLE_KEY в переменные окружения (см. README.md).",
    };
  }
  const id = String(formData.get("id") || "").trim();
  if (!id) return { ok: false, error: "Не указан идентификатор товара." };
  try {
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) return { ok: false, error: dbErrorMessage("удалить товар", error.message) };
    revalidatePath("/admin/products");
    return { ok: true, data: null };
  } catch (err) {
    return {
      ok: false,
      error: dbErrorMessage("удалить товар", err instanceof Error ? err.message : String(err)),
    };
  }
}
