import { getSupabase } from "./supabase";

/**
 * Saved lands (FR-19 MVP: point + typed area + name).
 * Rows are owned by the signed-in user; RLS enforces it server-side.
 */

const NOT_CONFIGURED =
  "Supabase is not configured. Add the Supabase keys to .env, then restart.";

export type Land = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  areaAcres: number;
  displayUnit: string;
  archived: boolean;
  attributes: Record<string, unknown>;
  createdAt: string;
};

function client() {
  const supabase = getSupabase();
  if (!supabase) throw new Error(NOT_CONFIGURED);
  return supabase;
}

function normalize(row: any): Land {
  return {
    id: row.id,
    name: row.name,
    lat: Number(row.lat),
    lng: Number(row.lng),
    areaAcres: Number(row.area_acres),
    displayUnit: row.display_unit ?? "acre",
    archived: !!row.archived,
    attributes: row.attributes ?? {},
    createdAt: row.created_at,
  };
}

export async function listLands({ includeArchived = false } = {}): Promise<Land[]> {
  let query = client()
    .from("lands")
    .select("id, name, lat, lng, area_acres, display_unit, archived, attributes, created_at")
    .order("created_at", { ascending: false });
  if (!includeArchived) query = query.eq("archived", false);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map(normalize);
}

export async function getLand(id: string): Promise<Land | null> {
  const { data, error } = await client()
    .from("lands")
    .select("id, name, lat, lng, area_acres, display_unit, archived, attributes, created_at")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data ? normalize(data) : null;
}

export async function createLand({
  name,
  lat,
  lng,
  areaAcres,
  displayUnit = "acre",
  attributes = {},
}: {
  name: string;
  lat: number;
  lng: number;
  areaAcres: number;
  displayUnit?: string;
  attributes?: Record<string, unknown>;
}): Promise<Land> {
  const { data, error } = await client()
    .from("lands")
    .insert({
      name: name.trim(),
      lat,
      lng,
      area_acres: areaAcres,
      display_unit: displayUnit,
      attributes,
    })
    .select("id, name, lat, lng, area_acres, display_unit, archived, attributes, created_at")
    .single();
  if (error) throw error;
  return normalize(data);
}

export async function updateLand(
  id: string,
  patch: { name?: string; areaAcres?: number; displayUnit?: string },
): Promise<void> {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) row.name = patch.name.trim();
  if (patch.areaAcres !== undefined) row.area_acres = patch.areaAcres;
  if (patch.displayUnit !== undefined) row.display_unit = patch.displayUnit;
  const { error } = await client().from("lands").update(row).eq("id", id);
  if (error) throw error;
}

export async function archiveLand(id: string): Promise<void> {
  const { error } = await client()
    .from("lands")
    .update({ archived: true, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function deleteLand(id: string): Promise<void> {
  const { error } = await client().from("lands").delete().eq("id", id);
  if (error) throw error;
}
