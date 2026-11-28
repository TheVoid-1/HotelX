import React from "react";
import { RoomsListClient } from "@/components/public/RoomsListClient";
import { fetchPublicRooms } from "@/components/public/serverPublicData";

export const revalidate = 30;

export default async function RoomsListPage() {
  const rooms = await fetchPublicRooms();
  return <RoomsListClient rooms={rooms} />;
}
