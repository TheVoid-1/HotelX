import { redirect } from "next/navigation";

/** Xodimlar panelining bosh manzili: login sahifasiga yo'naltiradi. */
export default function RootPage() {
  redirect("/login");
}
