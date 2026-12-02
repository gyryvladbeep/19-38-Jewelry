"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { updateProductOrder, type ActionResult } from "./actions";

const initialState: ActionResult<null> | null = null;

/**
 * Inline "Порядок" field + Save button for a single row on the admin
 * products LIST page (/admin/products) — same pattern as the "Порядок"
 * field on /admin/albums (see AlbumsManager.tsx), but standalone (not
 * nested inside the row's own <Link> to the product edit page). Lower
 * numbers show first everywhere the catalog is listed; see
 * src/data/products.ts (fetchProducts) for how this is applied.
 */
export default function ProductOrderForm({
  id,
  sortOrder,
}: {
  id: string;
  sortOrder: number;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState(updateProductOrder, initialState);

  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);

  return (
    <form action={action} className="flex shrink-0 items-center gap-1.5">
      <input type="hidden" name="id" value={id} />
      <label className="sr-only" htmlFor={`sort-order-${id}`}>
        Порядок
      </label>
      <input
        id={`sort-order-${id}`}
        name="sortOrder"
        type="number"
        defaultValue={sortOrder}
        className="w-16 border border-line bg-surface px-2 py-1.5 text-center text-sm outline-none focus:border-ink"
      />
      <button
        type="submit"
        disabled={pending}
        className="border border-line px-2.5 py-1.5 text-[11px] uppercase tracking-[0.08em] text-ink hover:border-ink disabled:opacity-60"
      >
        {pending ? "…" : "Сохранить"}
      </button>
      {state && !state.ok && (
        <span className="text-[11px] text-burgundy" role="alert">
          {state.error}
        </span>
      )}
    </form>
  );
}
