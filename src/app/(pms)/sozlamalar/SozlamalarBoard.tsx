"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  Check,
  Copy,
  Globe,
  KeyRound,
  LogOut,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  UserPlus,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { SlideOverDrawer } from "@/components/ui/SlideOverDrawer";
import { AppShell } from "@/components/shell/AppShell";
import { useActiveRole } from "@/components/shell/RoleContext";
import { KpiCard } from "@/components/ui/KpiCard";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { StatusPill } from "@/components/ui/StatusPill";
import { formatSom } from "@/lib/format";
import { sanitizeGuestName, sanitizePositiveAmount } from "@/lib/validation";
import { supabase } from "@/lib/supabase/client";
import { SystemSettingsPanel } from "@/components/sozlamalar/SystemSettingsPanel";
import {
  ROLE_LABELS,
  type DamageCatalogItem,
  type SiteContentItem,
  type StaffMember,
  type StaffRole,
} from "@/types/pms";

interface PasswordResetRequestRow {
  id: string;
  customer_id: string | null;
  phone: string;
  status: string;
  note: string | null;
  handled_by: string | null;
  created_at: string;
}

const SECTION_LABELS: Record<string, string> = {
  hero: "Bosh sahifa (Hero)",
  about: "Mehmonxona haqida",
  contacts: "Aloqa ma'lumotlari",
  rules: "Mehmonxona qoidalari",
  privacy: "Maxfiylik siyosati",
  faq: "Ko'p beriladigan savollar (FAQ)",
};

async function apiCall<T>(
  url: string,
  init?: RequestInit
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: (data as { error?: string }).error ?? "Server xatosi." };
    }
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, error: "Server bilan aloqa uzildi." };
  }
}

function sanitizeLogin(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "")
    .slice(0, 40);
}

interface IssuedCredential {
  fullName: string;
  login: string;
  tempPassword: string;
  mode: "yaratildi" | "tiklandi";
}

export function SozlamalarBoard() {
  const [staffDrawer, setStaffDrawer] = useState(false);
  const [catalogDrawer, setCatalogDrawer] = useState(false);
  const { user, ready } = useActiveRole();
  const [activeTab, setActiveTab] = useState<
    "tizim" | "xodimlar" | "zararlar" | "kontent" | "parol_tiklash"
  >("xodimlar");
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [activeSessionCounts, setActiveSessionCounts] = useState<
    Record<string, number>
  >({});
  const [catalog, setCatalog] = useState<DamageCatalogItem[]>([]);
  const [siteContents, setSiteContents] = useState<SiteContentItem[]>([]);
  const [editingContentKey, setEditingContentKey] = useState<string | null>(
    null
  );
  const [editTitleUz, setEditTitleUz] = useState("");
  const [editTitleRu, setEditTitleRu] = useState("");
  const [editJsonUz, setEditJsonUz] = useState("");
  const [editJsonRu, setEditJsonRu] = useState("");
  const [editPublished, setEditPublished] = useState(true);
  const [savingContent, setSavingContent] = useState(false);

  const [resetRequests, setResetRequests] = useState<PasswordResetRequestRow[]>(
    []
  );
  const [issuedCustomerCred, setIssuedCustomerCred] = useState<{
    phone: string;
    tempPassword: string;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  // New staff form
  const [newFullName, setNewFullName] = useState("");
  const [newLogin, setNewLogin] = useState("");
  const [newRole, setNewRole] = useState<StaffRole>("xona_xizmatchisi");
  const [newSalary, setNewSalary] = useState<number>(4200000);
  const [newWorkDays, setNewWorkDays] = useState<number>(26);
  const [creatingStaff, setCreatingStaff] = useState(false);

  // Staff edit state
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [editStaffSalary, setEditStaffSalary] = useState<number>(0);
  const [editStaffWorkDays, setEditStaffWorkDays] = useState<number>(26);
  const [editStaffRole, setEditStaffRole] = useState<StaffRole>("resepsionist");

  // Issued credential banner
  const [issuedCredential, setIssuedCredential] =
    useState<IssuedCredential | null>(null);
  const [copiedCred, setCopiedCred] = useState(false);

  // New damage catalog item
  const [newItemName, setNewItemName] = useState("");
  const [newItemPrice, setNewItemPrice] = useState<number>(150000);
  const [creatingItem, setCreatingItem] = useState(false);

  // Edit damage catalog item
  const [editingCatalogId, setEditingCatalogId] = useState<string | null>(null);
  const [editItemName, setEditItemName] = useState("");
  const [editItemPrice, setEditItemPrice] = useState<number>(0);

  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const isAdmin = user.role === "administrator";

  const loadData = useCallback(async () => {
    setLoading(true);
    const [staffRes, catRes, contentRes, resetRes] = await Promise.all([
      apiCall<{ staff: StaffMember[]; sessionCounts: Record<string, number> }>(
        "/api/pms/staff"
      ),
      supabase
        .from("damage_catalog")
        .select("*")
        .order("is_active", { ascending: false })
        .order("item_name", { ascending: true }),
      supabase
        .from("site_content")
        .select("*")
        .order("section_key", { ascending: true }),
      apiCall<{ requests: PasswordResetRequestRow[] }>(
        "/api/pms/password-reset-requests"
      ),
    ]);

    if (staffRes.ok) {
      setStaffList(staffRes.data.staff);
      setActiveSessionCounts(staffRes.data.sessionCounts ?? {});
    } else {
      setFeedback({ type: "error", text: staffRes.error });
    }
    if (catRes.data) setCatalog(catRes.data as DamageCatalogItem[]);
    if (contentRes.data) setSiteContents(contentRes.data as SiteContentItem[]);
    if (resetRes.ok) setResetRequests(resetRes.data.requests);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!ready || user.role !== "administrator") return;
    loadData();
  }, [loadData, ready, user.role]);

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return staffList;
    return staffList.filter(
      (s) =>
        s.full_name.toLowerCase().includes(q) ||
        s.login.toLowerCase().includes(q) ||
        ROLE_LABELS[s.role].toLowerCase().includes(q)
    );
  }, [staffList, searchQuery]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter((d) => d.item_name.toLowerCase().includes(q));
  }, [catalog, searchQuery]);

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const cleanName = sanitizeGuestName(newFullName).trim();
    const cleanLogin = sanitizeLogin(newLogin);

    if (cleanName.length < 3) {
      setFeedback({
        type: "error",
        text: "Xodim F.I.Sh. kamida 3 ta harfdan iborat bo'lishi shart.",
      });
      return;
    }
    if (cleanLogin.length < 3) {
      setFeedback({
        type: "error",
        text: "Kirish nomi kamida 3 ta belgidan iborat bo'lishi shart.",
      });
      return;
    }
    if (staffList.some((s) => s.login.toLowerCase() === cleanLogin)) {
      setFeedback({
        type: "error",
        text: `"${cleanLogin}" logini tizimda allaqachon mavjud.`,
      });
      return;
    }

    setCreatingStaff(true);
    try {
      const res = await apiCall<{ staff: StaffMember; tempPassword: string }>(
        "/api/pms/staff",
        {
          method: "POST",
          body: JSON.stringify({
            fullName: cleanName,
            login: cleanLogin,
            role: newRole,
            baseSalary: newSalary,
            workDays: newWorkDays,
          }),
        }
      );
      if (!res.ok) {
        setFeedback({ type: "error", text: res.error });
        return;
      }

      setStaffList((prev) => [res.data.staff, ...prev]);
      setIssuedCredential({
        fullName: cleanName,
        login: cleanLogin,
        tempPassword: res.data.tempPassword,
        mode: "yaratildi",
      });
      setCopiedCred(false);
      setNewFullName("");
      setNewLogin("");
      setStaffDrawer(false);
      setFeedback({
        type: "success",
        text: `${cleanName} uchun yangi akkaunt yaratildi.`,
      });
    } finally {
      setCreatingStaff(false);
    }
  };

  const handleResetPassword = async (member: StaffMember) => {
    setFeedback(null);
    if (member.id === user.id) {
      setFeedback({
        type: "error",
        text: "O'z parolingizni Profil sahifasidan almashtiring.",
      });
      return;
    }
    if (
      !window.confirm(
        `${member.full_name} parolini tiklaysizmi? Uning barcha faol sessiyalari yopiladi.`
      )
    ) {
      return;
    }
    const res = await apiCall<{ tempPassword: string }>(
      `/api/pms/staff/${member.id}/password`,
      { method: "POST" }
    );
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }

    setActiveSessionCounts((prev) => ({ ...prev, [member.id]: 0 }));
    setStaffList((prev) =>
      prev.map((s) =>
        s.id === member.id ? { ...s, must_change_password: true } : s
      )
    );
    setIssuedCredential({
      fullName: member.full_name,
      login: member.login,
      tempPassword: res.data.tempPassword,
      mode: "tiklandi",
    });
    setCopiedCred(false);
  };

  const handleToggleStaffActive = async (member: StaffMember) => {
    setFeedback(null);
    const next = !member.is_active;
    if (!next && member.id === user.id) {
      setFeedback({ type: "error", text: "O'zingizni bloklay olmaysiz." });
      return;
    }
    if (
      !next &&
      !window.confirm(
        `${member.full_name} akkauntini bloklaysizmi? Barcha faol sessiyalari yopiladi.`
      )
    ) {
      return;
    }
    const res = await apiCall<{ staff: StaffMember }>(
      `/api/pms/staff/${member.id}`,
      { method: "PATCH", body: JSON.stringify({ isActive: next }) }
    );
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    if (!next) {
      setActiveSessionCounts((prev) => ({ ...prev, [member.id]: 0 }));
    }
    setStaffList((prev) =>
      prev.map((s) => (s.id === member.id ? res.data.staff : s))
    );
    setFeedback({
      type: "success",
      text: `${member.full_name} ${next ? "faollashtirildi" : "bloklandi"}.`,
    });
  };

  const handleRevokeStaffSessions = async (member: StaffMember) => {
    setFeedback(null);
    const res = await apiCall<{ ok: boolean }>(
      `/api/pms/staff/${member.id}/sessions`,
      { method: "DELETE" }
    );
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setActiveSessionCounts((prev) => ({
      ...prev,
      [member.id]: member.id === user.id ? 1 : 0,
    }));
    setFeedback({
      type: "success",
      text:
        member.id === user.id
          ? "Boshqa qurilmalardagi sessiyalaringiz yopildi."
          : `${member.full_name} uchun barcha faol sessiyalar tugatildi.`,
    });
  };

  const startEditSiteContent = (item: SiteContentItem) => {
    setEditingContentKey(item.section_key);
    setEditTitleUz(item.title_uz);
    setEditTitleRu(item.title_ru);
    setEditJsonUz(JSON.stringify(item.content_uz ?? {}, null, 2));
    setEditJsonRu(JSON.stringify(item.content_ru ?? {}, null, 2));
    setEditPublished(item.is_published);
  };

  const handleSaveSiteContent = async (sectionKey: string) => {
    setFeedback(null);
    let parsedUz: Record<string, unknown>;
    let parsedRu: Record<string, unknown>;
    try {
      parsedUz = JSON.parse(editJsonUz);
      parsedRu = JSON.parse(editJsonRu);
    } catch {
      setFeedback({
        type: "error",
        text: "JSON formati noto'g'ri. Iltimos, sintaksisni tekshiring.",
      });
      return;
    }

    setSavingContent(true);
    try {
      const { data, error } = await supabase
        .from("site_content")
        .update({
          title_uz: editTitleUz.trim(),
          title_ru: editTitleRu.trim(),
          content_uz: parsedUz as never,
          content_ru: parsedRu as never,
          is_published: editPublished,
          updated_by: user.id !== "loading" ? user.id : null,
          updated_at: new Date().toISOString(),
        })
        .eq("section_key", sectionKey)
        .select("*")
        .single();

      if (error || !data) {
        setFeedback({
          type: "error",
          text: "Sayt kontentini saqlashda xatolik yuz berdi.",
        });
        return;
      }

      setSiteContents((prev) =>
        prev.map((c) =>
          c.section_key === sectionKey ? (data as SiteContentItem) : c
        )
      );
      setEditingContentKey(null);
      void fetch("/api/pms/revalidate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tags: ["site-content"] }),
      }).catch(() => undefined);
      setFeedback({
        type: "success",
        text: `${SECTION_LABELS[sectionKey] ?? sectionKey} kontenti saqlandi.`,
      });
    } finally {
      setSavingContent(false);
    }
  };

  const handleResolveResetRequest = async (
    req: PasswordResetRequestRow,
    action: "approve" | "reject"
  ) => {
    setFeedback(null);
    const res = await apiCall<{
      status: string;
      phone?: string;
      tempPassword?: string;
    }>("/api/pms/password-reset-requests", {
      method: "PATCH",
      body: JSON.stringify({ id: req.id, action }),
    });
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setResetRequests((prev) =>
      prev.map((r) =>
        r.id === req.id
          ? {
              ...r,
              status: res.data.status,
              note:
                action === "approve"
                  ? "Vaqtinchalik parol berildi"
                  : "Administrator tomonidan rad etildi",
            }
          : r
      )
    );
    if (action === "approve" && res.data.tempPassword) {
      setIssuedCustomerCred({
        phone: req.phone,
        tempPassword: res.data.tempPassword,
      });
      setFeedback({
        type: "success",
        text: `${req.phone} uchun vaqtinchalik parol yaratildi. U faqat hozir ko'rsatiladi.`,
      });
    } else {
      setFeedback({ type: "success", text: "So'rov rad etildi." });
    }
  };

  const handleApproveResetRequest = (req: PasswordResetRequestRow) =>
    handleResolveResetRequest(req, "approve");
  const handleRejectResetRequest = (req: PasswordResetRequestRow) =>
    handleResolveResetRequest(req, "reject");

  const startEditStaff = (member: StaffMember) => {
    setEditingStaffId(member.id);
    setEditStaffSalary(member.base_salary);
    setEditStaffWorkDays(member.work_days || 26);
    setEditStaffRole(member.role);
  };

  const handleSaveStaffEdit = async (memberId: string) => {
    setFeedback(null);
    const res = await apiCall<{ staff: StaffMember; sessionsRevoked: boolean }>(
      `/api/pms/staff/${memberId}`,
      {
        method: "PATCH",
        body: JSON.stringify({
          baseSalary: editStaffSalary,
          workDays: editStaffWorkDays,
          role: editStaffRole,
        }),
      }
    );
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setStaffList((prev) =>
      prev.map((s) => (s.id === memberId ? res.data.staff : s))
    );
    if (res.data.sessionsRevoked) {
      setActiveSessionCounts((prev) => ({ ...prev, [memberId]: 0 }));
    }
    setEditingStaffId(null);
    setFeedback({
      type: "success",
      text: res.data.sessionsRevoked
        ? "Saqlandi. Rol o'zgargani uchun xodim qayta kirishi kerak."
        : "Xodim ma'lumotlari saqlandi.",
    });
  };

  const handleCreateCatalogItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const cleanName = newItemName.trim().slice(0, 120);
    if (cleanName.length < 3) {
      setFeedback({
        type: "error",
        text: "Buyum nomi kamida 3 ta belgidan iborat bo'lsin.",
      });
      return;
    }

    setCreatingItem(true);
    try {
      const { data, error } = await supabase
        .from("damage_catalog")
        .insert({
          item_name: cleanName,
          fixed_price: newItemPrice,
          is_active: true,
        })
        .select("*")
        .single();

      if (error || !data) {
        setFeedback({
          type: "error",
          text: "Katalog bandini qo'shishda xatolik yuz berdi.",
        });
        return;
      }

      await supabase.from("audit_logs").insert({
        actor_name: user.fullName,
        actor_role: ROLE_LABELS[user.role],
        category: "Sozlamalar",
        action: `Zarar katalogiga yangi band qo'shildi: ${cleanName}`,
        details: `Qat'iy narx: ${formatSom(newItemPrice)}`,
      });

      setCatalog((prev) => [data as DamageCatalogItem, ...prev]);
      setNewItemName("");
      setNewItemPrice(150000);
      setFeedback({
        type: "success",
        text: `"${cleanName}" zarar katalogiga qo'shildi.`,
      });
    } finally {
      setCreatingItem(false);
    }
  };

  const startEditCatalog = (item: DamageCatalogItem) => {
    setEditingCatalogId(item.id);
    setEditItemName(item.item_name);
    setEditItemPrice(item.fixed_price);
  };

  const handleSaveCatalogEdit = async (itemId: string) => {
    setFeedback(null);
    const cleanName = editItemName.trim().slice(0, 120);
    if (cleanName.length < 3) {
      setFeedback({
        type: "error",
        text: "Buyum nomi bo'sh bo'lishi mumkin emas.",
      });
      return;
    }

    const { error } = await supabase
      .from("damage_catalog")
      .update({
        item_name: cleanName,
        fixed_price: editItemPrice,
      })
      .eq("id", itemId);

    if (!error) {
      setCatalog((prev) =>
        prev.map((d) =>
          d.id === itemId
            ? { ...d, item_name: cleanName, fixed_price: editItemPrice }
            : d
        )
      );
      setEditingCatalogId(null);
      await supabase.from("audit_logs").insert({
        actor_name: user.fullName,
        actor_role: ROLE_LABELS[user.role],
        category: "Sozlamalar",
        action: `Zarar katalogi narxi yangilandi: ${cleanName}`,
        details: `Yangi qat'iy narx: ${formatSom(editItemPrice)}`,
      });
      setFeedback({
        type: "success",
        text: `"${cleanName}" narxi yangilandi.`,
      });
    }
  };

  const handleToggleCatalogActive = async (item: DamageCatalogItem) => {
    const next = !item.is_active;
    const { error } = await supabase
      .from("damage_catalog")
      .update({ is_active: next })
      .eq("id", item.id);
    if (!error) {
      setCatalog((prev) =>
        prev.map((d) => (d.id === item.id ? { ...d, is_active: next } : d))
      );
    }
  };

  const copyCredentialText = async () => {
    if (!issuedCredential) return;
    const text = `HotelX PMS Kirish\nXodim: ${issuedCredential.fullName}\nLogin: ${issuedCredential.login}\nVaqtinchalik parol: ${issuedCredential.tempPassword}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCred(true);
    } catch {
      setCopiedCred(false);
    }
  };

  if (!ready) {
    return (
      <AppShell title="Tizim Sozlamalari">
        <div
          className="pms-panel p-6 text-[12.5px]"
          style={{ color: "var(--text-3)" }}
        >
          Sessiya tekshirilmoqda...
        </div>
      </AppShell>
    );
  }

  if (!isAdmin) {
    return (
      <AppShell title="Tizim Sozlamalari">
        <div className="pms-panel p-6 flex items-center gap-3">
          <ShieldAlert size={20} style={{ color: "var(--warning)" }} />
          <div>
            <div
              className="text-[14px] font-bold"
              style={{ color: "var(--text-0)" }}
            >
              Kirish cheklangan
            </div>
            <div
              className="text-[12px] mt-0.5"
              style={{ color: "var(--text-2)" }}
            >
              Sozlamalar, xodim akkauntlari va zarar katalogi narxlari faqat
              Administrator (Hotel Egasi) tomonidan boshqariladi.
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Tizim Sozlamalari"
      searchPlaceholder="Xodim, login yoki zarar bandi..."
      onSearchChange={setSearchQuery}
    >
      <div className="flex flex-col gap-4">
        {/* KPI Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiCard
            label="Jami Xodim Akkauntlari"
            value={staffList.length}
            sub={`${staffList.filter((s) => s.is_active).length} ta faol`}
          />
          <KpiCard
            label="Parol Tiklash Kutilmoqda"
            value={staffList.filter((s) => s.must_change_password).length}
            dot="warning"
            sub="Birinchi kirishda almashtiriladi"
          />
          <KpiCard
            label="Zararlar Katalogi"
            value={catalog.length}
            dot="info"
            sub={`${catalog.filter((d) => d.is_active).length} ta faol band`}
          />
          <KpiCard
            label="Narx Nazorati"
            value="Qat'iy"
            dot="success"
            sub="Xizmatchi o'zgartira olmaydi"
          />
        </section>

        {/* Sub-navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("tizim")}
              className="px-3.5 py-2 rounded-[7px] text-[12px] font-semibold border flex items-center gap-2 cursor-pointer"
              style={{
                background:
                  activeTab === "tizim" ? "var(--primary-subtle)" : "var(--bg-surface)",
                borderColor:
                  activeTab === "tizim" ? "var(--primary-border)" : "var(--border-1)",
                color: activeTab === "tizim" ? "var(--text-0)" : "var(--text-2)",
              }}
            >
              <Building2 size={14} />
              <span>Tizim</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("xodimlar")}
              className="px-3.5 py-2 rounded-[7px] text-[12px] font-semibold border flex items-center gap-2 cursor-pointer"
              style={{
                background:
                  activeTab === "xodimlar"
                    ? "var(--primary-subtle)"
                    : "var(--bg-surface)",
                borderColor:
                  activeTab === "xodimlar"
                    ? "var(--primary-border)"
                    : "var(--border-1)",
                color:
                  activeTab === "xodimlar" ? "var(--text-0)" : "var(--text-2)",
              }}
            >
              <UserPlus size={14} />
              <span>Xodim Akkauntlari ({staffList.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("zararlar")}
              className="px-3.5 py-2 rounded-[7px] text-[12px] font-semibold border flex items-center gap-2 cursor-pointer"
              style={{
                background:
                  activeTab === "zararlar"
                    ? "var(--primary-subtle)"
                    : "var(--bg-surface)",
                borderColor:
                  activeTab === "zararlar"
                    ? "var(--primary-border)"
                    : "var(--border-1)",
                color:
                  activeTab === "zararlar" ? "var(--text-0)" : "var(--text-2)",
              }}
            >
              <Wrench size={14} />
              <span>Zararlar Katalogi Narxlari ({catalog.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("kontent")}
              className="px-3.5 py-2 rounded-[7px] text-[12px] font-semibold border flex items-center gap-2 cursor-pointer"
              style={{
                background:
                  activeTab === "kontent"
                    ? "var(--primary-subtle)"
                    : "var(--bg-surface)",
                borderColor:
                  activeTab === "kontent"
                    ? "var(--primary-border)"
                    : "var(--border-1)",
                color:
                  activeTab === "kontent" ? "var(--text-0)" : "var(--text-2)",
              }}
            >
              <Globe size={14} />
              <span>Sayt kontenti (UZ/RU) ({siteContents.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("parol_tiklash")}
              className="px-3.5 py-2 rounded-[7px] text-[12px] font-semibold border flex items-center gap-2 cursor-pointer"
              style={{
                background:
                  activeTab === "parol_tiklash"
                    ? "var(--primary-subtle)"
                    : "var(--bg-surface)",
                borderColor:
                  activeTab === "parol_tiklash"
                    ? "var(--primary-border)"
                    : "var(--border-1)",
                color:
                  activeTab === "parol_tiklash"
                    ? "var(--text-0)"
                    : "var(--text-2)",
              }}
            >
              <RefreshCw size={14} />
              <span>
                Parol tiklash so&apos;rovlari (
                {resetRequests.filter((r) => r.status === "kutilmoqda").length})
              </span>
            </button>
          </div>

          {feedback && (
            <div
              className="text-[11.5px] px-3 py-1.5 rounded-[6px] border"
              style={{
                background:
                  feedback.type === "error"
                    ? "var(--danger-tint)"
                    : "var(--success-tint)",
                borderColor:
                  feedback.type === "error"
                    ? "var(--danger)"
                    : "var(--success)",
                color:
                  feedback.type === "error"
                    ? "var(--danger-text)"
                    : "var(--success-text)",
              }}
            >
              {feedback.text}
            </div>
          )}
        </div>

        {/* One-time Issued Credential Banner */}
        {issuedCredential && (
          <div
            className="pms-panel p-4 flex flex-wrap items-center justify-between gap-3"
            style={{ borderColor: "var(--primary-border)" }}
          >
            <div className="flex flex-col gap-1">
              <div
                className="text-[12.5px] font-bold flex items-center gap-2"
                style={{ color: "var(--text-0)" }}
              >
                <KeyRound size={15} style={{ color: "var(--primary)" }} />
                <span>
                  {issuedCredential.fullName} uchun kirish ma&apos;lumotlari{" "}
                  {issuedCredential.mode === "yaratildi"
                    ? "yaratildi"
                    : "tiklandi"}
                </span>
              </div>
              <div
                className="text-[11.5px] flex flex-wrap items-center gap-3"
                style={{ color: "var(--text-2)" }}
              >
                <span>
                  Login:{" "}
                  <strong style={{ color: "var(--text-0)" }}>
                    {issuedCredential.login}
                  </strong>
                </span>
                <span>
                  Vaqtinchalik parol:{" "}
                  <code
                    className="px-2 py-0.5 rounded border text-[11.5px] font-bold"
                    style={{
                      background: "var(--bg-control)",
                      borderColor: "var(--border-2)",
                      color: "var(--text-0)",
                    }}
                  >
                    {issuedCredential.tempPassword}
                  </code>
                </span>
                <span className="text-[10.5px]" style={{ color: "var(--warning-text)" }}>
                  Xodim birinchi kirishda parolni yangilashi shart.
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={copyCredentialText}
                className="px-3 py-1.5 rounded-[6px] border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer"
                style={{
                  background: "var(--bg-control)",
                  borderColor: "var(--border-2)",
                  color: "var(--text-0)",
                }}
              >
                {copiedCred ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedCred ? "Nusxalandi" : "Nusxalash"}</span>
              </button>
              <button
                type="button"
                onClick={() => setIssuedCredential(null)}
                className="px-2.5 py-1.5 rounded-[6px] border text-[11px] cursor-pointer"
                style={{
                  background: "transparent",
                  borderColor: "var(--border-1)",
                  color: "var(--text-3)",
                }}
              >
                Yopish
              </button>
            </div>
          </div>
        )}

        {activeTab === "tizim" ? (
          <SystemSettingsPanel />
        ) : loading ? (
          <div
            className="pms-panel p-8 text-center text-[12px]"
            style={{ color: "var(--text-3)" }}
          >
            Sozlamalar yuklanmoqda...
          </div>
        ) : activeTab === "xodimlar" ? (
          <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setStaffDrawer(true)}
                className="btn-primary-gradient self-end py-2 px-4 rounded-[6px] text-[12px] font-semibold cursor-pointer transition-all active:scale-[0.98]"
              >
                Yangi xodim akkaunti
              </button>
            {/* Staff List */}
            <div className="pms-panel p-4 flex flex-col gap-3">
              <div
                className="pb-2.5 border-b"
                style={{ borderColor: "var(--border-1)" }}
              >
                <h2
                  className="text-[14px] font-bold"
                  style={{ color: "var(--text-0)" }}
                >
                  Xodimlar va Akkauntlar Ro&apos;yxati
                </h2>
                <p
                  className="text-[11px] mt-0.5"
                  style={{ color: "var(--text-3)" }}
                >
                  Xodim rollari, oylik stavkalari va parol tiklash boshqaruvi
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[11.5px]">
                  <thead>
                    <tr
                      style={{
                        background: "var(--bg-table-head)",
                        borderBottom: "1px solid var(--border-1)",
                      }}
                    >
                      {[
                        "Xodim / Login",
                        "Rol & Norma",
                        "Asosiy Stavka",
                        "Holati",
                        "Harakatlar",
                      ].map((h) => (
                        <th
                          key={h}
                          className="text-left py-2.5 px-3 text-[10px] font-semibold uppercase tracking-[0.06em]"
                          style={{ color: "var(--text-3)" }}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStaff.map((member) => {
                      const isEditing = editingStaffId === member.id;
                      return (
                        <tr
                          key={member.id}
                          style={{ borderBottom: "1px solid var(--border-1)" }}
                        >
                          <td className="py-2.5 px-3">
                            <Link
                              href={`/profil/${member.id}`}
                              className="font-semibold hover:underline"
                              style={{ color: "var(--text-0)" }}
                              title="Xodim profilini ochish"
                            >
                              {member.full_name}
                            </Link>
                            <div
                              className="text-[10px]"
                              style={{ color: "var(--text-3)" }}
                            >
                              @{member.login}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            {isEditing ? (
                              <div className="flex flex-col gap-1">
                                <CustomSelect
                                  ariaLabel="Xodim roli"
                                  value={editStaffRole}
                                  onChange={(val) =>
                                    setEditStaffRole(val as StaffRole)
                                  }
                                  className="w-full min-w-[140px]"
                                  triggerClassName="py-1 px-2 text-[11px]"
                                  options={(
                                    Object.keys(ROLE_LABELS) as StaffRole[]
                                  ).map((r) => ({
                                    value: r,
                                    label: ROLE_LABELS[r],
                                  }))}
                                />
                                <label
                                  className="flex items-center gap-1.5 text-[10px]"
                                  style={{ color: "var(--text-3)" }}
                                >
                                  <span>Oylik norma</span>
                                  <input
                                    type="number"
                                    min={1}
                                    max={31}
                                    value={editStaffWorkDays}
                                    onChange={(e) =>
                                      setEditStaffWorkDays(
                                        Math.min(
                                          31,
                                          Math.max(1, Number(e.target.value) || 1)
                                        )
                                      )
                                    }
                                    className="pms-input py-1 px-2 text-[11px] w-16"
                                  />
                                  <span>kun</span>
                                </label>
                              </div>
                            ) : (
                              <div>
                                <div style={{ color: "var(--text-1)" }}>
                                  {ROLE_LABELS[member.role]}
                                </div>
                                <div
                                  className="text-[10px]"
                                  style={{ color: "var(--text-3)" }}
                                >
                                  Norma: {member.work_days || 26} kun/oy
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {isEditing ? (
                              <input
                                type="text"
                                inputMode="numeric"
                                value={
                                  editStaffSalary > 0
                                    ? formatSom(editStaffSalary, false)
                                    : ""
                                }
                                onChange={(e) =>
                                  setEditStaffSalary(
                                    sanitizePositiveAmount(e.target.value, 12)
                                  )
                                }
                                className="pms-input py-1 px-2 text-[11px] w-32"
                              />
                            ) : (
                              <span
                                className="font-semibold"
                                style={{ color: "var(--text-0)" }}
                              >
                                {formatSom(member.base_salary)}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex flex-col gap-1 items-start">
                              <StatusPill
                                label={member.is_active ? "Faol" : "Nofaol"}
                                tone={member.is_active ? "success" : "danger"}
                              />
                              {member.must_change_password && (
                                <StatusPill
                                  label="Parol tiklangan"
                                  tone="warning"
                                  compact
                                />
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {isEditing ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSaveStaffEdit(member.id)
                                    }
                                    className="px-2 py-1 rounded-[5px] text-[10.5px] font-semibold border cursor-pointer"
                                    style={{
                                      background: "var(--primary-subtle)",
                                      borderColor: "var(--primary-border)",
                                      color: "var(--text-0)",
                                    }}
                                  >
                                    Saqlash
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingStaffId(null)}
                                    className="px-2 py-1 rounded-[5px] text-[10.5px] border cursor-pointer"
                                    style={{
                                      background: "var(--bg-control)",
                                      borderColor: "var(--border-1)",
                                      color: "var(--text-3)",
                                    }}
                                  >
                                    Bekor
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => startEditStaff(member)}
                                    className="px-2 py-1 rounded-[5px] text-[10.5px] border cursor-pointer"
                                    style={{
                                      background: "var(--bg-control)",
                                      borderColor: "var(--border-1)",
                                      color: "var(--text-1)",
                                    }}
                                  >
                                    Tahrirlash
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleResetPassword(member)}
                                    className="px-2 py-1 rounded-[5px] text-[10.5px] border cursor-pointer"
                                    style={{
                                      background: "var(--bg-control)",
                                      borderColor: "var(--border-1)",
                                      color: "var(--warning-text)",
                                    }}
                                  >
                                    Parolni tiklash
                                  </button>
                                  {(activeSessionCounts[member.id] ?? 0) > 0 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleRevokeStaffSessions(member)
                                      }
                                      className="px-2 py-1 rounded-[5px] text-[10.5px] border cursor-pointer flex items-center gap-1"
                                      style={{
                                        background: "var(--bg-control)",
                                        borderColor: "var(--border-1)",
                                        color: "var(--text-2)",
                                      }}
                                      title="Faol sessiyalarni bekor qilish"
                                    >
                                      <LogOut size={11} />
                                      <span>
                                        Sessiya ({activeSessionCounts[member.id]})
                                      </span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleStaffActive(member)
                                    }
                                    className="px-2 py-1 rounded-[5px] text-[10.5px] border cursor-pointer"
                                    style={{
                                      background: "var(--bg-control)",
                                      borderColor: "var(--border-1)",
                                      color: member.is_active
                                        ? "var(--danger-text)"
                                        : "var(--success-text)",
                                    }}
                                  >
                                    {member.is_active
                                      ? "Faolsizlantirish"
                                      : "Faollashtirish"}
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Create New Staff Account Form */}
            <SlideOverDrawer
                open={staffDrawer}
                onClose={() => setStaffDrawer(false)}
                title="Yangi xodim akkaunti"
                width="md"
              >
                {feedback && (
                  <div
                    role="status"
                    className="text-[11.5px] px-3 py-2 rounded-[6px] border"
                    style={{
                      background: feedback.type === "error" ? "var(--danger-tint)" : "var(--success-tint)",
                      borderColor: feedback.type === "error" ? "var(--danger-line)" : "var(--success-line)",
                      color: feedback.type === "error" ? "var(--danger-text)" : "var(--success-text)",
                    }}
                  >
                    {feedback.text}
                  </div>
                )}
                <form
              onSubmit={handleCreateStaff}
              className="flex flex-col gap-3"
            >

              <div className="flex flex-col gap-1">
                <label
                  className="text-[10px] font-semibold uppercase tracking-[0.06em]"
                  style={{ color: "var(--text-2)" }}
                >
                  F.I.Sh. (Maks. 50 belgi)
                </label>
                <input
                  type="text"
                  maxLength={50}
                  value={newFullName}
                  onChange={(e) =>
                    setNewFullName(sanitizeGuestName(e.target.value))
                  }
                  placeholder="Masalan: Aziza Karimova"
                  className="pms-input w-full"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex flex-col gap-1">
                  <label
                    className="text-[10px] font-semibold uppercase tracking-[0.06em]"
                    style={{ color: "var(--text-2)" }}
                  >
                    Login
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={newLogin}
                    onChange={(e) => setNewLogin(sanitizeLogin(e.target.value))}
                    placeholder="aziza.hk"
                    className="pms-input w-full"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    className="text-[10px] font-semibold uppercase tracking-[0.06em]"
                    style={{ color: "var(--text-2)" }}
                  >
                    Rol
                  </label>
                  <CustomSelect
                    ariaLabel="Yangi xodim roli"
                    value={newRole}
                    onChange={(val) => setNewRole(val as StaffRole)}
                    className="w-full"
                    options={(Object.keys(ROLE_LABELS) as StaffRole[]).map(
                      (r) => ({
                        value: r,
                        label: ROLE_LABELS[r],
                      })
                    )}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  className="text-[10px] font-semibold uppercase tracking-[0.06em]"
                  style={{ color: "var(--text-2)" }}
                >
                  Oylik ish kunlari normasi
                </label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={newWorkDays}
                  onChange={(e) =>
                    setNewWorkDays(
                      Math.min(31, Math.max(1, Number(e.target.value) || 1))
                    )
                  }
                  className="pms-input w-full"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  className="text-[10px] font-semibold uppercase tracking-[0.06em]"
                  style={{ color: "var(--text-2)" }}
                >
                  Asosiy Oylik Stavka (so&apos;m)
                </label>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={newSalary > 0 ? formatSom(newSalary, false) : ""}
                    onChange={(e) =>
                      setNewSalary(sanitizePositiveAmount(e.target.value, 12))
                    }
                    className="pms-input w-full pr-14"
                  />
                  <span
                    className="absolute right-3 text-[11px]"
                    style={{ color: "var(--text-3)" }}
                  >
                    so&apos;m
                  </span>
                </div>
              </div>

              <div
                className="text-[11px] rounded-[6px] border px-3 py-2"
                style={{
                  borderColor: "var(--border-1)",
                  color: "var(--text-2)",
                  background: "var(--bg-control)",
                }}
              >
                Vaqtinchalik parol server tomonidan xavfsiz tarzda yaratiladi va
                faqat bir marta ko&apos;rsatiladi.
              </div>

              <button
                type="submit"
                disabled={creatingStaff}
                className="btn-primary-gradient w-full py-2.5 px-4 rounded-[6px] text-[12px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 mt-1"
              >
                <Plus size={14} />
                <span>
                  {creatingStaff ? "Yaratilmoqda..." : "Akkauntni Yaratish"}
                </span>
              </button>
            </form>
              </SlideOverDrawer>

          </div>
        ) : activeTab === "zararlar" ? (
          <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setCatalogDrawer(true)}
                className="btn-primary-gradient self-end py-2 px-4 rounded-[6px] text-[12px] font-semibold cursor-pointer transition-all active:scale-[0.98]"
              >
                Katalogga band qo'shish
              </button>
            {/* Damage Catalog Table */}
            <div className="pms-panel p-4 flex flex-col gap-3">
              <div
                className="pb-2.5 border-b"
                style={{ borderColor: "var(--border-1)" }}
              >
                <h2
                  className="text-[14px] font-bold"
                  style={{ color: "var(--text-0)" }}
                >
                  Zararlar Katalogi va Qat&apos;iy Narxlar
                </h2>
                <p
                  className="text-[11px] mt-0.5"
                  style={{ color: "var(--text-3)" }}
                >
                  Bu yerda belgilangan narxlar Tozalash Xizmati modulida qat&apos;iy
                  qo&apos;llaniladi — xona xizmatchilari narxni tahrirlay olmaydi.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[11.5px]">
                  <thead>
                    <tr
                      style={{
                        background: "var(--bg-table-head)",
                        borderBottom: "1px solid var(--border-1)",
                      }}
                    >
                      {["Buyum / Zarar Nomi", "Qat'iy Narxi", "Holati", "Harakatlar"].map(
                        (h) => (
                          <th
                            key={h}
                            className="text-left py-2.5 px-3 text-[10px] font-semibold uppercase tracking-[0.06em]"
                            style={{ color: "var(--text-3)" }}
                          >
                            {h}
                          </th>
                        )
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCatalog.map((item) => {
                      const isEditing = editingCatalogId === item.id;
                      return (
                        <tr
                          key={item.id}
                          style={{ borderBottom: "1px solid var(--border-1)" }}
                        >
                          <td className="py-2.5 px-3">
                            {isEditing ? (
                              <input
                                type="text"
                                maxLength={120}
                                value={editItemName}
                                onChange={(e) =>
                                  setEditItemName(e.target.value)
                                }
                                className="pms-input w-full py-1 px-2 text-[11.5px]"
                              />
                            ) : (
                              <span
                                className="font-medium"
                                style={{ color: "var(--text-0)" }}
                              >
                                {item.item_name}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {isEditing ? (
                              <input
                                type="text"
                                inputMode="numeric"
                                value={
                                  editItemPrice > 0
                                    ? formatSom(editItemPrice, false)
                                    : ""
                                }
                                onChange={(e) =>
                                  setEditItemPrice(
                                    sanitizePositiveAmount(e.target.value, 12)
                                  )
                                }
                                className="pms-input py-1 px-2 text-[11.5px] w-36"
                              />
                            ) : (
                              <span
                                className="font-bold"
                                style={{ color: "var(--text-0)" }}
                              >
                                {formatSom(item.fixed_price)}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <StatusPill
                              label={item.is_active ? "Faol" : "O'chirilgan"}
                              tone={item.is_active ? "success" : "danger"}
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-1.5">
                              {isEditing ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSaveCatalogEdit(item.id)
                                    }
                                    className="px-2.5 py-1 rounded-[5px] text-[10.5px] font-semibold border inline-flex items-center gap-1 cursor-pointer"
                                    style={{
                                      background: "var(--primary-subtle)",
                                      borderColor: "var(--primary-border)",
                                      color: "var(--text-0)",
                                    }}
                                  >
                                    <Save size={11} />
                                    <span>Saqlash</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingCatalogId(null)}
                                    className="px-2 py-1 rounded-[5px] text-[10.5px] border cursor-pointer"
                                    style={{
                                      background: "var(--bg-control)",
                                      borderColor: "var(--border-1)",
                                      color: "var(--text-3)",
                                    }}
                                  >
                                    Bekor
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => startEditCatalog(item)}
                                    className="px-2.5 py-1 rounded-[5px] text-[10.5px] border cursor-pointer"
                                    style={{
                                      background: "var(--bg-control)",
                                      borderColor: "var(--border-1)",
                                      color: "var(--text-1)",
                                    }}
                                  >
                                    Narxni tahrirlash
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleCatalogActive(item)
                                    }
                                    className="px-2.5 py-1 rounded-[5px] text-[10.5px] border cursor-pointer"
                                    style={{
                                      background: "var(--bg-control)",
                                      borderColor: "var(--border-1)",
                                      color: item.is_active
                                        ? "var(--danger-text)"
                                        : "var(--success-text)",
                                    }}
                                  >
                                    {item.is_active
                                      ? "O'chirish"
                                      : "Yoqish"}
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Add New Damage Catalog Item */}
            <SlideOverDrawer
                open={catalogDrawer}
                onClose={() => setCatalogDrawer(false)}
                title="Katalogga yangi band"
                width="md"
              >
                {feedback && (
                  <div
                    role="status"
                    className="text-[11.5px] px-3 py-2 rounded-[6px] border"
                    style={{
                      background: feedback.type === "error" ? "var(--danger-tint)" : "var(--success-tint)",
                      borderColor: feedback.type === "error" ? "var(--danger-line)" : "var(--success-line)",
                      color: feedback.type === "error" ? "var(--danger-text)" : "var(--success-text)",
                    }}
                  >
                    {feedback.text}
                  </div>
                )}
                <form
              onSubmit={handleCreateCatalogItem}
              className="flex flex-col gap-3"
            >

              <div className="flex flex-col gap-1">
                <label
                  className="text-[10px] font-semibold uppercase tracking-[0.06em]"
                  style={{ color: "var(--text-2)" }}
                >
                  Buyum yoki Zarar Nomi (Maks. 120 belgi)
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  placeholder="Masalan: Mini-bar oynasi sinishi"
                  className="pms-input w-full"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  className="text-[10px] font-semibold uppercase tracking-[0.06em]"
                  style={{ color: "var(--text-2)" }}
                >
                  Qat&apos;iy Narx (so&apos;m)
                </label>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={
                      newItemPrice > 0 ? formatSom(newItemPrice, false) : ""
                    }
                    onChange={(e) =>
                      setNewItemPrice(
                        sanitizePositiveAmount(e.target.value, 12)
                      )
                    }
                    className="pms-input w-full pr-14"
                  />
                  <span
                    className="absolute right-3 text-[11px]"
                    style={{ color: "var(--text-3)" }}
                  >
                    so&apos;m
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={creatingItem}
                className="btn-primary-gradient w-full py-2.5 px-4 rounded-[6px] text-[12px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 mt-1"
              >
                <Plus size={14} />
                <span>
                  {creatingItem ? "Qo'shilmoqda..." : "Katalogga Qo'shish"}
                </span>
              </button>
            </form>
              </SlideOverDrawer>

          </div>
        ) : null}

        {/* TAB 3: Sayt Kontenti (UZ/RU) */}
        {activeTab === "kontent" && (
          <div className="pms-panel p-4 flex flex-col gap-3">
            <div
              className="pb-2.5 border-b flex flex-wrap items-center justify-between gap-2"
              style={{ borderColor: "var(--border-1)" }}
            >
              <div className="flex items-center gap-2">
                <Globe size={16} style={{ color: "var(--primary)" }} />
                <h3
                  className="text-[14px] font-bold"
                  style={{ color: "var(--text-0)" }}
                >
                  Ommaviy Sayt Kontenti (O&apos;zbekcha / Ruscha)
                </h3>
              </div>
              <StatusPill label="CMS" tone="info" />
            </div>

            {siteContents.length === 0 ? (
              <div
                className="text-[12px] py-6 text-center"
                style={{ color: "var(--text-3)" }}
              >
                Sayt kontenti bo&apos;limlari topilmadi.
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {siteContents.map((item) => {
                  const isEditing = editingContentKey === item.section_key;
                  return (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-[8px] border flex flex-col gap-3 transition-all hover:-translate-y-0.5 hover:shadow-md"
                      style={{
                        background: "var(--bg-card-inner)",
                        borderColor: "var(--border-1)",
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="text-[13px] font-bold"
                            style={{ color: "var(--text-0)" }}
                          >
                            {SECTION_LABELS[item.section_key] ??
                              item.section_key}
                          </span>
                          <code
                            className="text-[10.5px] px-1.5 py-0.5 rounded border"
                            style={{
                              background: "var(--bg-control)",
                              borderColor: "var(--border-1)",
                              color: "var(--text-2)",
                            }}
                          >
                            {item.section_key}
                          </code>
                          <StatusPill
                            label={item.is_published ? "Chop etilgan" : "Yashirin"}
                            tone={item.is_published ? "success" : "bosh"}
                          />
                        </div>

                        {!isEditing ? (
                          <button
                            type="button"
                            onClick={() => startEditSiteContent(item)}
                            className="px-3 py-1 rounded-[6px] border text-[11px] font-semibold cursor-pointer"
                            style={{
                              background: "var(--bg-control)",
                              borderColor: "var(--border-1)",
                              color: "var(--text-1)",
                            }}
                          >
                            Tahrirlash
                          </button>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={savingContent}
                              onClick={() =>
                                handleSaveSiteContent(item.section_key)
                              }
                              className="btn-primary-gradient px-3 py-1 rounded-[6px] text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-60"
                            >
                              <Save size={12} />
                              <span>
                                {savingContent ? "Saqlanmoqda..." : "Saqlash"}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingContentKey(null)}
                              className="px-2.5 py-1 rounded-[6px] border text-[11px] cursor-pointer"
                              style={{
                                background: "var(--bg-control)",
                                borderColor: "var(--border-1)",
                                color: "var(--text-3)",
                              }}
                            >
                              Bekor
                            </button>
                          </div>
                        )}
                      </div>

                      {!isEditing ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11.5px]">
                          <div>
                            <div
                              className="text-[10px] font-semibold uppercase mb-0.5"
                              style={{ color: "var(--text-3)" }}
                            >
                              Sarlavha (UZ)
                            </div>
                            <div style={{ color: "var(--text-1)" }}>
                              {item.title_uz}
                            </div>
                          </div>
                          <div>
                            <div
                              className="text-[10px] font-semibold uppercase mb-0.5"
                              style={{ color: "var(--text-3)" }}
                            >
                              Sarlavha (RU)
                            </div>
                            <div style={{ color: "var(--text-1)" }}>
                              {item.title_ru}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-3">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              <label
                                className="block text-[10px] font-semibold uppercase mb-1"
                                style={{ color: "var(--text-2)" }}
                              >
                                Sarlavha (UZ)
                              </label>
                              <input
                                type="text"
                                value={editTitleUz}
                                onChange={(e) => setEditTitleUz(e.target.value)}
                                className="pms-input w-full"
                              />
                            </div>
                            <div>
                              <label
                                className="block text-[10px] font-semibold uppercase mb-1"
                                style={{ color: "var(--text-2)" }}
                              >
                                Sarlavha (RU)
                              </label>
                              <input
                                type="text"
                                value={editTitleRu}
                                onChange={(e) => setEditTitleRu(e.target.value)}
                                className="pms-input w-full"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              <label
                                className="block text-[10px] font-semibold uppercase mb-1"
                                style={{ color: "var(--text-2)" }}
                              >
                                Kontent JSON (UZ)
                              </label>
                              <textarea
                                rows={7}
                                value={editJsonUz}
                                onChange={(e) => setEditJsonUz(e.target.value)}
                                className="pms-input w-full font-mono text-[11px]"
                              />
                            </div>
                            <div>
                              <label
                                className="block text-[10px] font-semibold uppercase mb-1"
                                style={{ color: "var(--text-2)" }}
                              >
                                Kontent JSON (RU)
                              </label>
                              <textarea
                                rows={7}
                                value={editJsonRu}
                                onChange={(e) => setEditJsonRu(e.target.value)}
                                className="pms-input w-full font-mono text-[11px]"
                              />
                            </div>
                          </div>

                          <label className="flex items-center gap-2 text-[11.5px] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editPublished}
                              onChange={(e) => setEditPublished(e.target.checked)}
                            />
                            <span style={{ color: "var(--text-1)" }}>
                              Ommaviy saytda ko&apos;rsatilsin
                            </span>
                          </label>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: Parol Tiklash So'rovlari (Mijoz kabineti) */}
        {activeTab === "parol_tiklash" && (
          <div className="pms-panel p-4 flex flex-col gap-3">
            <div
              className="pb-2.5 border-b flex flex-wrap items-center justify-between gap-2"
              style={{ borderColor: "var(--border-1)" }}
            >
              <div className="flex items-center gap-2">
                <RefreshCw size={16} style={{ color: "var(--primary)" }} />
                <h3
                  className="text-[14px] font-bold"
                  style={{ color: "var(--text-0)" }}
                >
                  Mijoz Kabineti Parol Tiklash So&apos;rovlari
                </h3>
              </div>
              <StatusPill
                label={`${resetRequests.filter((r) => r.status === "kutilmoqda").length} ta kutilmoqda`}
                tone="warning"
              />
            </div>

            {issuedCustomerCred && (
              <div
                className="p-3 rounded-[8px] border flex flex-wrap items-center justify-between gap-3"
                style={{
                  background: "var(--primary-subtle)",
                  borderColor: "var(--primary-border)",
                }}
              >
                <div className="text-[12px]" style={{ color: "var(--text-0)" }}>
                  Telefon <strong>{issuedCustomerCred.phone}</strong> uchun
                  vaqtinchalik parol:{" "}
                  <code className="px-2 py-0.5 rounded bg-[var(--bg-code)] font-bold">
                    {issuedCustomerCred.tempPassword}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => setIssuedCustomerCred(null)}
                  className="text-[11px] px-2 py-1 rounded border cursor-pointer"
                  style={{
                    borderColor: "var(--border-1)",
                    color: "var(--text-2)",
                  }}
                >
                  Yopish
                </button>
              </div>
            )}

            {resetRequests.length === 0 ? (
              <div
                className="text-[12px] py-6 text-center"
                style={{ color: "var(--text-3)" }}
              >
                Parol tiklash so&apos;rovlari mavjud emas.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[12px]">
                  <thead>
                    <tr
                      className="border-b text-[10.5px] uppercase"
                      style={{
                        borderColor: "var(--border-1)",
                        color: "var(--text-3)",
                      }}
                    >
                      <th className="py-2 pr-3">Telefon</th>
                      <th className="py-2 pr-3">Holat</th>
                      <th className="py-2 pr-3">Izoh</th>
                      <th className="py-2 pr-3">Sana</th>
                      <th className="py-2 text-right">Amallar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resetRequests.map((req) => (
                      <tr
                        key={req.id}
                        className="border-b"
                        style={{ borderColor: "var(--border-1)" }}
                      >
                        <td
                          className="py-2.5 pr-3 font-semibold"
                          style={{ color: "var(--text-0)" }}
                        >
                          {req.phone}
                        </td>
                        <td className="py-2.5 pr-3">
                          <StatusPill
                            label={req.status}
                            tone={
                              req.status === "bajarildi"
                                ? "success"
                                : req.status === "rad_etilgan"
                                ? "danger"
                                : "warning"
                            }
                          />
                        </td>
                        <td
                          className="py-2.5 pr-3 text-[11px]"
                          style={{ color: "var(--text-2)" }}
                        >
                          {req.note ?? "-"}
                        </td>
                        <td
                          className="py-2.5 pr-3 text-[11px]"
                          style={{ color: "var(--text-3)" }}
                        >
                          {new Date(req.created_at).toLocaleString("uz-UZ")}
                        </td>
                        <td className="py-2.5 text-right">
                          {req.status === "kutilmoqda" ? (
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleApproveResetRequest(req)}
                                className="px-2.5 py-1 rounded-[5px] text-[11px] font-semibold cursor-pointer"
                                style={{
                                  background: "var(--primary-subtle)",
                                  color: "var(--text-0)",
                                  border: "1px solid var(--primary-border)",
                                }}
                              >
                                Parol berish
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRejectResetRequest(req)}
                                className="px-2.5 py-1 rounded-[5px] text-[11px] border cursor-pointer"
                                style={{
                                  background: "var(--bg-control)",
                                  borderColor: "var(--border-1)",
                                  color: "var(--danger-text)",
                                }}
                              >
                                Rad etish
                              </button>
                            </div>
                          ) : (
                            <span
                              className="text-[11px]"
                              style={{ color: "var(--text-3)" }}
                            >
                              Ko&apos;rib chiqilgan
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
