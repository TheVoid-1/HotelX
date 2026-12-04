import React from "react";
import { notFound } from "next/navigation";
import { RoomCategoryClient } from "@/components/public/RoomCategoryClient";
import { fetchPublicRooms } from "@/components/public/serverPublicData";

export const revalidate = 30;

export async function generateStaticParams() {
  const rooms = await fetchPublicRooms();
  const categories = Array.from(new Set(rooms.map((r) => r.category)));
  return categories.map((category) => ({ category }));
}

export default async function RoomCategoryDetailPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const decodedCategory = decodeURIComponent(category);
  const allRooms = await fetchPublicRooms();
  const matchingRooms = allRooms.filter(
    (r) => r.category.toLowerCase() === decodedCategory.toLowerCase()
  );

  if (allRooms.length > 0 && matchingRooms.length === 0) {
    notFound();
  }

  return (
    <RoomCategoryClient
      category={matchingRooms[0]?.category ?? decodedCategory}
      rooms={matchingRooms}
    />
  );
}
