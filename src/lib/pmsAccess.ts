import type { StaffRole } from "@/types/pms";

/**
 * PMS marshrutlari va ularga ruxsat etilgan rollar.
 * Middleware (server) va RoleContext (client) shu yagona jadvaldan foydalanadi.
 */
export const PMS_ROUTE_ROLES: ReadonlyArray<{ prefix: string; roles: readonly StaffRole[] }> = [
  { prefix: "/pms", roles: ["administrator", "resepsionist"] },
  { prefix: "/taqvim", roles: ["administrator", "resepsionist"] },
  { prefix: "/bronlar", roles: ["administrator", "resepsionist"] },
  { prefix: "/xonalar", roles: ["administrator", "resepsionist"] },
  { prefix: "/mehmonlar", roles: ["administrator", "resepsionist"] },
  { prefix: "/tozalash", roles: ["administrator", "resepsionist", "xona_xizmatchisi"] },
  { prefix: "/kassa", roles: ["administrator", "resepsionist"] },
  { prefix: "/xizmatlar", roles: ["administrator", "resepsionist", "xizmat_xodimi"] },
  {
    prefix: "/maoshlar",
    roles: ["administrator", "resepsionist", "xona_xizmatchisi", "xizmat_xodimi"],
  },
  {
    prefix: "/bildirishnomalar",
    roles: ["administrator", "resepsionist", "xona_xizmatchisi", "xizmat_xodimi"],
  },
  {
    prefix: "/profil",
    roles: ["administrator", "resepsionist", "xona_xizmatchisi", "xizmat_xodimi"],
  },
  { prefix: "/tarix", roles: ["administrator", "resepsionist"] },
  { prefix: "/hisobotlar", roles: ["administrator"] },
  { prefix: "/arxiv", roles: ["administrator"] },
  { prefix: "/sozlamalar", roles: ["administrator"] },
];

export function matchPmsRoute(pathname: string | null | undefined) {
  if (!pathname) return null;
  return (
    PMS_ROUTE_ROLES.find(
      (r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`)
    ) ?? null
  );
}

export function isPmsPath(pathname: string | null | undefined): boolean {
  return matchPmsRoute(pathname) !== null;
}

export function canAccessPmsPath(role: StaffRole, pathname: string): boolean {
  const route = matchPmsRoute(pathname);
  if (!route) return true;
  // /profil/[id] (boshqa xodim profili) faqat administrator uchun
  if (route.prefix === "/profil" && pathname.startsWith("/profil/")) {
    return role === "administrator";
  }
  return route.roles.includes(role);
}

export function getHomePathForRole(role: StaffRole): string {
  if (role === "xona_xizmatchisi") return "/tozalash";
  if (role === "xizmat_xodimi") return "/xizmatlar";
  return "/pms";
}
