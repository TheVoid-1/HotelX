import React, { Suspense } from "react";
import { BookingRequestClient } from "@/components/public/BookingRequestClient";
import {
  fetchPublicRooms,
  fetchPublicServices,
} from "@/components/public/serverPublicData";

export const revalidate = 30;

export default async function BookingRequestPage() {
  const [rooms, services] = await Promise.all([
    fetchPublicRooms(),
    fetchPublicServices(),
  ]);

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-16 text-sm text-[#5C5346]">
          Yuklanmoqda...
        </div>
      }
    >
      <BookingRequestClient rooms={rooms} services={services} />
    </Suspense>
  );
}
