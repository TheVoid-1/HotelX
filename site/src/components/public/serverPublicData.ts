import { cache } from "react";
import { unstable_cache } from "next/cache";
import { getSupabaseServer } from "@/lib/supabase/server";

export interface PublicRoomSummary {
  id: string;
  room_number: string;
  floor: number;
  category: string;
  base_price: number;
  capacity: number;
  is_vip: boolean;
}

export interface PublicServiceSummary {
  id: string;
  name: string;
  category: string;
  price: number;
}

export interface SiteContentRecord {
  section_key: string;
  title_uz: string;
  title_ru: string;
  content_uz: unknown;
  content_ru: unknown;
  is_published: boolean;
}

const getCachedPublicRooms = unstable_cache(
  async (): Promise<PublicRoomSummary[]> => {
    try {
      const supabase = getSupabaseServer();
      const { data, error } = await supabase
        .from("rooms")
        .select("id, room_number, floor, category, base_price, capacity, is_vip")
        .eq("operational_status", "faol")
        .order("base_price", { ascending: true });

      if (error || !data) return [];
      return data;
    } catch {
      return [];
    }
  },
  ["public-rooms-v1"],
  { revalidate: 60, tags: ["public-rooms"] }
);

const getCachedPublicServices = unstable_cache(
  async (): Promise<PublicServiceSummary[]> => {
    try {
      const supabase = getSupabaseServer();
      const { data, error } = await supabase
        .from("services")
        .select("id, name, category, price")
        .eq("is_active", true)
        .eq("show_on_public_site", true)
        .order("name", { ascending: true });

      if (error || !data) return [];
      return data;
    } catch {
      return [];
    }
  },
  ["public-services-v1"],
  { revalidate: 60, tags: ["public-services"] }
);

const getCachedAllSiteContent = unstable_cache(
  async (): Promise<SiteContentRecord[]> => {
    try {
      const supabase = getSupabaseServer();
      const { data, error } = await supabase
        .from("site_content")
        .select(
          "section_key, title_uz, title_ru, content_uz, content_ru, is_published"
        )
        .eq("is_published", true);

      if (error || !data) return [];
      return data as SiteContentRecord[];
    } catch {
      return [];
    }
  },
  ["public-site-content-all-v1"],
  { revalidate: 60, tags: ["site-content"] }
);

export const fetchPublicRooms = cache(async () => getCachedPublicRooms());
export const fetchPublicServices = cache(async () => getCachedPublicServices());
export const fetchSiteContent = cache(
  async (sectionKey: string): Promise<SiteContentRecord | null> => {
    const all = await getCachedAllSiteContent();
    return all.find((row) => row.section_key === sectionKey) ?? null;
  }
);
