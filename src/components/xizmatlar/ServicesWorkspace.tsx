"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { CheckCircle2, Edit3, Globe, Plus, ShieldAlert, Wrench } from "lucide-react";
import { SlideOverDrawer } from "@/components/ui/SlideOverDrawer";
import { AppShell } from "@/components/shell/AppShell";
import { useActiveRole } from "@/components/shell/RoleContext";
import { useSound } from "@/components/shell/SoundProvider";
import { KpiCard } from "@/components/ui/KpiCard";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { StatusPill } from "@/components/ui/StatusPill";
import { supabase } from "@/lib/supabase/client";
import { formatSom, formatUzDate } from "@/lib/format";
import { limitNoteLength, sanitizePositiveAmount } from "@/lib/validation";
import {
  ROLE_LABELS,
  type AuditLogItem,
  type RoomItem,
  type ServiceItem,
  type ServiceRequestItem,
  type StaffMember,
} from "@/types/pms";
import { SERVICE_CATEGORIES, type ServiceFormPayload } from "./ServiceModal";

const ServiceModal = dynamic(
  () => import("./ServiceModal").then((m) => m.ServiceModal),
  { ssr: false }
);

interface ServiceTaskItem {
  id: string;
  title: string;
  taskType: "Transfer" | "Ta'mir" | "Yetkazish" | "Xizmat";
  roomNumber: string;
  assigneeName: string;
  status: "kutilmoqda" | "bajarildi";
  createdAt: string;
  sourceRoomId?: string;
  /** service_tasks jadvalidagi haqiqiy vazifa (xona holatidan hosil qilinganlarda bo'lmaydi) */
  dbTaskId?: string;
  assigneeId?: string | null;
}

interface ServiceTaskRow {
  id: string;
  title: string;
  description: string | null;
  room_id: string | null;
  assigned_to: string | null;
  status: string;
  priority: string;
  created_at: string;
}

const TASK_TYPE_PREFIX = /^\[(Transfer|Ta'mir|Yetkazish|Xizmat)\]\s*/;

const revalidatePublicServices = () =>
  fetch("/api/pms/revalidate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tags: ["public-services"] }),
  }).catch(() => undefined);

export function ServicesWorkspace() {
  const [taskDrawer, setTaskDrawer] = useState(false);
  const { user } = useActiveRole();
  const { playTap, playSwitch, playModal, playConfirm } = useSound();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"katalog" | "vazifalar" | "sorovlar">("katalog");
  const [categoryFilter, setCategoryFilter] = useState<string>("Barchasi");

  const [services, setServices] = useState<ServiceItem[]>([]);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequestItem[]>([]);
  const [reqProposedPrices, setReqProposedPrices] = useState<Record<string, number>>({});
  const [reqNotes, setReqNotes] = useState<Record<string, string>>({});
  const [serviceStaff, setServiceStaff] = useState<StaffMember[]>([]);
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [tasks, setTasks] = useState<ServiceTaskItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceItem | null>(
    null
  );

  // Quick Task Creator State
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskType, setNewTaskType] =
    useState<ServiceTaskItem["taskType"]>("Xizmat");
  const [newTaskRoom, setNewTaskRoom] = useState("");
  const [newTaskAssignee, setNewTaskAssignee] = useState("");

  useEffect(() => {
    if (user.role === "xizmat_xodimi") {
      setActiveTab("vazifalar");
    }
  }, [user.role]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const [servicesRes, staffRes, roomsRes, tasksRes, reqRes] = await Promise.all([
      supabase
        .from("services")
        .select("*")
        .order("category", { ascending: true })
        .order("name", { ascending: true }),
      supabase
        .from("staff")
        .select("id, login, full_name, role, is_active")
        .eq("role", "xizmat_xodimi")
        .eq("is_active", true),
      supabase
        .from("rooms")
        .select("*")
        .order("room_number", { ascending: true }),
      supabase
        .from("service_tasks")
        .select("id, title, description, room_id, assigned_to, status, priority, created_at")
        .neq("status", "bekor_qilingan")
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("service_requests")
        .select("*")
        .order("created_at", { ascending: false }),
    ]);

    if (servicesRes.error) {
      setErrorMsg("Xizmatlar katalogini yuklashda xatolik yuz berdi.");
    } else if (servicesRes.data) {
      setServices(servicesRes.data as ServiceItem[]);
    }

    if (reqRes.data) {
      setServiceRequests(reqRes.data as ServiceRequestItem[]);
    }

    const staffList = (staffRes.data ?? []) as unknown as StaffMember[];
    setServiceStaff(staffList);
    setNewTaskAssignee((prev) => prev || staffList[0]?.id || "");

    const roomList = (roomsRes.data ?? []) as RoomItem[];
    setRooms(roomList);
    setNewTaskRoom((prev) => prev || roomList[0]?.id || "");

    const staffById = new Map(staffList.map((s) => [s.id, s.full_name]));
    const roomById = new Map(roomList.map((r) => [r.id, r.room_number]));
    const derivedTasks: ServiceTaskItem[] = [];

    // 1. Haqiqiy vazifalar (service_tasks)
    for (const t of (tasksRes.data ?? []) as ServiceTaskRow[]) {
      const typeMatch = t.title.match(TASK_TYPE_PREFIX);
      derivedTasks.push({
        id: `task-${t.id}`,
        dbTaskId: t.id,
        title: t.title.replace(TASK_TYPE_PREFIX, ""),
        taskType: (typeMatch?.[1] as ServiceTaskItem["taskType"]) ?? "Xizmat",
        roomNumber: t.room_id ? roomById.get(t.room_id) ?? "---" : "---",
        assigneeName: t.assigned_to
          ? staffById.get(t.assigned_to) ?? "Xodim"
          : "Tayinlanmagan",
        assigneeId: t.assigned_to,
        status: t.status === "bajarildi" ? "bajarildi" : "kutilmoqda",
        createdAt: t.created_at,
        sourceRoomId: undefined,
      });
    }

    // 2. Ta'mirdagi xonalar (xona holatidan avtomatik, saqlanmaydi)
    for (const r of roomList) {
      if (r.operational_status === "tamirda") {
        derivedTasks.push({
          id: `room-task-${r.id}`,
          title: `${r.room_number}-xona texnik ta'mir tekshiruvi`,
          taskType: "Ta'mir",
          roomNumber: r.room_number,
          assigneeName: "Texnik xizmat",
          assigneeId: null,
          status: "kutilmoqda",
          createdAt: new Date().toISOString(),
          sourceRoomId: r.id,
        });
      }
    }

    setTasks(derivedTasks);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const canManageCatalog = user.role === "administrator";
  const hasPageAccess =
    user.role === "administrator" ||
    user.role === "resepsionist" ||
    user.role === "xizmat_xodimi";

  const kpis = useMemo(() => {
    const total = services.length;
    const active = services.filter((s) => s.is_active).length;
    const onPublicSite = services.filter(
      (s) => s.is_active && s.show_on_public_site
    ).length;
    const pendingTasks = tasks.filter((t) => t.status === "kutilmoqda").length;
    return { total, active, onPublicSite, pendingTasks };
  }, [services, tasks]);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return services.filter((s) => {
      if (categoryFilter !== "Barchasi" && s.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [services, categoryFilter, searchQuery]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      // Xizmat xodimi faqat o'ziga biriktirilgan (yoki umumiy ta'mir) vazifalarni ko'radi
      if (
        user.role === "xizmat_xodimi" &&
        t.assigneeId !== user.id &&
        !t.sourceRoomId
      ) {
        return false;
      }
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.roomNumber.toLowerCase().includes(q) ||
        t.assigneeName.toLowerCase().includes(q)
      );
    });
  }, [tasks, searchQuery, user.role, user.id]);

  const handleTogglePublicSite = async (service: ServiceItem) => {
    if (!canManageCatalog) return;
    setTogglingId(service.id);
    const nextVal = !service.show_on_public_site;
    playSwitch(nextVal);

    setServices((prev) =>
      prev.map((s) =>
        s.id === service.id ? { ...s, show_on_public_site: nextVal } : s
      )
    );

    const { error } = await supabase
      .from("services")
      .update({ show_on_public_site: nextVal })
      .eq("id", service.id);

    if (error) {
      setServices((prev) =>
        prev.map((s) =>
          s.id === service.id
            ? { ...s, show_on_public_site: service.show_on_public_site }
            : s
        )
      );
      setErrorMsg("Ommaviy sayt holatini yangilashda xatolik yuz berdi.");
    } else {
      await supabase.from("audit_logs").insert({
        actor_name: user.fullName,
        actor_role: ROLE_LABELS[user.role],
        category: "Xizmatlar",
        action: `${service.name} — ommaviy saytda ${nextVal ? "ko'rsatildi" : "yashirildi"}`.slice(
          0,
          200
        ),
        details: `${service.category} · ${formatSom(service.price)}`.slice(
          0,
          300
        ),
      });
    }
    setTogglingId(null);
    void revalidatePublicServices();
  };

  const handleToggleActive = async (service: ServiceItem) => {
    if (!canManageCatalog) return;
    setTogglingId(service.id);
    const nextVal = !service.is_active;

    const { error } = await supabase
      .from("services")
      .update({ is_active: nextVal })
      .eq("id", service.id);

    if (error) {
      setErrorMsg("Xizmat holatini o'zgartirishda xatolik yuz berdi.");
    } else {
      setServices((prev) =>
        prev.map((s) =>
          s.id === service.id ? { ...s, is_active: nextVal } : s
        )
      );
      await supabase.from("audit_logs").insert({
        actor_name: user.fullName,
        actor_role: ROLE_LABELS[user.role],
        category: "Xizmatlar",
        action: `${service.name} — ${nextVal ? "faollashtirildi" : "nofaol qilindi"}`.slice(
          0,
          200
        ),
        details: service.category,
      });
    }
    setTogglingId(null);
    void revalidatePublicServices();
  };

  const handleSaveService = async (payload: ServiceFormPayload) => {
    setSubmitting(true);
    setErrorMsg(null);

    if (payload.id) {
      const { error } = await supabase
        .from("services")
        .update({
          name: payload.name,
          category: payload.category,
          price: payload.price,
          show_on_public_site: payload.show_on_public_site,
          is_active: payload.is_active,
        })
        .eq("id", payload.id);

      if (error) {
        setErrorMsg("Xizmatni tahrirlashda xatolik yuz berdi.");
        setSubmitting(false);
        return;
      }

      await supabase.from("audit_logs").insert({
        actor_name: user.fullName,
        actor_role: ROLE_LABELS[user.role],
        category: "Xizmatlar",
        action: `Xizmat tahrirlandi: ${payload.name}`.slice(0, 200),
        details: `${payload.category} · ${formatSom(payload.price)} · Sayt: ${
          payload.show_on_public_site ? "Ha" : "Yo'q"
        }`.slice(0, 300),
      });
    } else {
      const { error } = await supabase.from("services").insert({
        name: payload.name,
        category: payload.category,
        price: payload.price,
        show_on_public_site: payload.show_on_public_site,
        is_active: payload.is_active,
      });

      if (error) {
        setErrorMsg("Yangi xizmat qo'shishda xatolik yuz berdi.");
        setSubmitting(false);
        return;
      }

      await supabase.from("audit_logs").insert({
        actor_name: user.fullName,
        actor_role: ROLE_LABELS[user.role],
        category: "Xizmatlar",
        action: `Yangi xizmat qo'shildi: ${payload.name}`.slice(0, 200),
        details: `${payload.category} · ${formatSom(payload.price)} · Sayt: ${
          payload.show_on_public_site ? "Ko'rsatiladi" : "Yashirin"
        }`.slice(0, 300),
      });
    }

    setModalOpen(false);
    void revalidatePublicServices();
    setEditingService(null);
    playConfirm();
    await loadData();
    setSubmitting(false);
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmed = newTaskTitle.trim().slice(0, 100);
    if (trimmed.length < 2) {
      setErrorMsg("Vazifa matnini kiriting.");
      return;
    }
    if (user.role === "xizmat_xodimi") return;

    const room = rooms.find((r) => r.id === newTaskRoom) ?? null;
    const { data, error } = await supabase
      .from("service_tasks")
      .insert({
        title: `[${newTaskType}] ${trimmed}`.slice(0, 120),
        room_id: room?.id ?? null,
        assigned_to: newTaskAssignee || null,
        created_by: user.id !== "loading" ? user.id : null,
        status: "yangi",
        priority: newTaskType === "Ta'mir" ? "muhim" : "oddiy",
      })
      .select("id")
      .single();

    if (error || !data) {
      setErrorMsg("Vazifani saqlashda xatolik yuz berdi.");
      return;
    }

    const assigneeName =
      serviceStaff.find((s) => s.id === newTaskAssignee)?.full_name ?? "Tayinlanmagan";
    setNewTaskTitle("");
    await supabase.from("audit_logs").insert({
      actor_name: user.fullName,
      actor_role: ROLE_LABELS[user.role],
      category: "Vazifa",
      action: `Vazifa biriktirildi: ${trimmed}`.slice(0, 200),
      details: `${newTaskType} · ${room ? `${room.room_number}-xona · ` : ""}Mas'ul: ${assigneeName}`.slice(0, 300),
    });
    await loadData();
  };

  const handleCompleteTask = async (task: ServiceTaskItem) => {
    setErrorMsg(null);
    if (task.dbTaskId) {
      if (user.role === "xizmat_xodimi" && task.assigneeId !== user.id) {
        setErrorMsg("Faqat sizga biriktirilgan vazifani yakunlay olasiz.");
        return;
      }
      const { error } = await supabase
        .from("service_tasks")
        .update({ status: "bajarildi", completed_at: new Date().toISOString() })
        .eq("id", task.dbTaskId)
        .neq("status", "bajarildi");
      if (error) {
        setErrorMsg("Vazifani yakunlashda xatolik.");
        return;
      }
    } else if (task.sourceRoomId) {
      // Xonani faol holatga qaytarish faqat administrator/resepsionist tomonidan
      if (user.role === "xizmat_xodimi") {
        setErrorMsg("Xonani faol holatga qaytarishni administrator yoki resepsionist tasdiqlaydi.");
        return;
      }
      await supabase
        .from("rooms")
        .update({ operational_status: "faol" })
        .eq("id", task.sourceRoomId);
    }

    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: "bajarildi" } : t))
    );

    await supabase.from("audit_logs").insert({
      actor_name: user.fullName,
      actor_role: ROLE_LABELS[user.role],
      category: "Vazifa",
      action: `Vazifa bajarildi: ${task.title}`.slice(0, 200),
      details: `${task.taskType} · ${task.roomNumber}-xona`,
    });
  };

  const handleAcceptServiceRequest = async (sr: ServiceRequestItem) => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const staffId = user.id !== "loading" ? user.id : null;
      // Narxni faqat administrator/resepsionist o'zgartira oladi
      const canChangePrice =
        user.role === "administrator" || user.role === "resepsionist";
      const proposed = canChangePrice ? reqProposedPrices[sr.id] : undefined;
      const hasPriceChange =
        proposed !== undefined && proposed > 0 && proposed !== sr.unit_price_snapshot;
      const reply = (reqNotes[sr.id] ?? "").trim() || null;

      const { error } = await supabase
        .from("service_requests")
        .update({
          status: "tasdiqlangan",
          proposed_price: hasPriceChange ? proposed : sr.proposed_price,
          price_consent_status: hasPriceChange ? "kutilmoqda" : sr.price_consent_status,
          staff_reply: reply,
          reviewed_by: staffId,
        })
        .eq("id", sr.id)
        .eq("status", "yangi");

      if (error) {
        setErrorMsg("So'rovni qabul qilishda xatolik yuz berdi.");
        return;
      }
      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  const handleRejectServiceRequest = async (sr: ServiceRequestItem) => {
    setErrorMsg(null);
    const reason = (reqNotes[sr.id] ?? "").trim();
    if (reason.length < 3) {
      setErrorMsg("Rad etish sababini kiriting (kamida 3 belgi).");
      return;
    }
    setSubmitting(true);
    try {
      const staffId = user.id !== "loading" ? user.id : null;
      const { error } = await supabase
        .from("service_requests")
        .update({
          status: "rad_etilgan",
          rejection_reason: reason.slice(0, 220),
          reviewed_by: staffId,
        })
        .eq("id", sr.id);

      if (error) {
        setErrorMsg("So'rovni rad etishda xatolik.");
        return;
      }
      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteServiceRequest = async (sr: ServiceRequestItem) => {
    setErrorMsg(null);
    if (sr.price_consent_status === "kutilmoqda") {
      setErrorMsg("Mijoz yangi narxga rozilik bermaguncha bajarib bo'lmaydi.");
      return;
    }
    if (sr.price_consent_status === "rad_etildi") {
      setErrorMsg(
        "Mijoz taklif qilingan narxni rad etgan. Xizmatni bekor qiling yoki mijoz bilan yangi narx kelishing."
      );
      return;
    }
    setSubmitting(true);
    try {
      // Atomik: rozilikni tekshiradi, summani bir marta bronga yozadi va holatni yakunlaydi
      const { error } = await supabase.rpc("complete_service_request", {
        p_request_id: sr.id,
        p_by: user.id !== "loading" ? user.id : undefined,
      });

      if (error) {
        const msg = error.message ?? "";
        setErrorMsg(
          msg.startsWith("price_") || msg.startsWith("booking_not_active") || msg.startsWith("request_not_confirmed")
            ? msg.split(":").slice(1).join(":").trim()
            : "Xizmatni yakunlashda xatolik yuz berdi."
        );
        await loadData();
        return;
      }

      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelServiceRequest = async (sr: ServiceRequestItem) => {
    setErrorMsg(null);
    if (user.role === "xizmat_xodimi") return;
    setSubmitting(true);
    try {
      const { error } = await supabase
        .from("service_requests")
        .update({
          status: "bekor_qilingan",
          rejection_reason: "Mijoz taklif qilingan narxni rad etdi",
          reviewed_by: user.id !== "loading" ? user.id : null,
        })
        .eq("id", sr.id)
        .eq("charge_recorded", false);
      if (error) {
        setErrorMsg("So'rovni bekor qilishda xatolik.");
        return;
      }
      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Xizmatlar va Vazifalar"
      searchPlaceholder="Xizmat nomi, kategoriya, xona..."
      onSearchChange={setSearchQuery}
    >
      {!hasPageAccess ? (
        <div className="pms-panel p-8 flex flex-col items-center justify-center text-center gap-2 max-w-[520px] mx-auto mt-10">
          <ShieldAlert size={28} style={{ color: "var(--warning)" }} />
          <div
            className="text-[15px] font-bold"
            style={{ color: "var(--text-0)" }}
          >
            Xizmatlar bo&apos;limiga kirish cheklangan
          </div>
          <p className="text-[12px]" style={{ color: "var(--text-2)" }}>
            Ushbu sahifa Administrator, Resepsionist va Xizmat Xodimi rollari
            uchun ochiq. Hozirgi rol: {ROLE_LABELS[user.role]}.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {/* KPIs */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiCard
              label="Jami Xizmatlar"
              value={kpis.total}
              sub="Katalogdagi barcha xizmat turlari"
            />
            <KpiCard
              label="Faol Xizmatlar"
              value={kpis.active}
              dot="success"
              sub="Hisob-kitobga qo'shish uchun ochiq"
            />
            <KpiCard
              label="Ommaviy Saytda"
              value={kpis.onPublicSite}
              dot="info"
              sub="Onlayn bron qilishda ko'rinadi"
            />
            <KpiCard
              label="Kutilayotgan Vazifalar"
              value={kpis.pendingTasks}
              dot="warning"
              sub="Transfer, ta'mir va yetkazish"
            />
          </section>

          {errorMsg && (
            <div
              className="px-4 py-2.5 rounded-[8px] border text-[12px]"
              style={{
                background: "var(--danger-tint)",
                borderColor: "var(--danger-line)",
                color: "var(--danger-text)",
              }}
            >
              {errorMsg}
            </div>
          )}

          {/* Switch Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {user.role !== "xizmat_xodimi" && (
                <button
                  type="button"
                  onClick={() => setActiveTab("katalog")}
                  className="px-3.5 py-2 rounded-[6px] border text-[12px] font-semibold cursor-pointer flex items-center gap-2"
                  style={{
                    background:
                      activeTab === "katalog"
                        ? "var(--primary-subtle)"
                        : "var(--bg-control)",
                    borderColor:
                      activeTab === "katalog"
                        ? "var(--primary-border)"
                        : "var(--border-1)",
                    color:
                      activeTab === "katalog"
                        ? "var(--text-0)"
                        : "var(--text-2)",
                  }}
                >
                  <Globe size={14} />
                  <span>Xizmatlar Katalogi</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveTab("vazifalar")}
                className="px-3.5 py-2 rounded-[6px] border text-[12px] font-semibold cursor-pointer flex items-center gap-2"
                style={{
                  background:
                    activeTab === "vazifalar"
                      ? "var(--primary-subtle)"
                      : "var(--bg-control)",
                  borderColor:
                    activeTab === "vazifalar"
                      ? "var(--primary-border)"
                      : "var(--border-1)",
                  color:
                    activeTab === "vazifalar"
                      ? "var(--text-0)"
                      : "var(--text-2)",
                }}
              >
                <Wrench size={14} />
                <span>Xizmat Vazifalari ({kpis.pendingTasks})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("sorovlar")}
                className="px-3.5 py-2 rounded-[6px] border text-[12px] font-semibold cursor-pointer flex items-center gap-2"
                style={{
                  background:
                    activeTab === "sorovlar"
                      ? "var(--primary-subtle)"
                      : "var(--bg-control)",
                  borderColor:
                    activeTab === "sorovlar"
                      ? "var(--primary-border)"
                      : "var(--border-1)",
                  color:
                    activeTab === "sorovlar"
                      ? "var(--text-0)"
                      : "var(--text-2)",
                }}
              >
                <CheckCircle2 size={14} />
                <span>
                  Mijoz xizmat so&apos;rovlari (
                  {serviceRequests.filter((s) => s.status === "yangi" || s.status === "tasdiqlangan").length}
                  )
                </span>
              </button>
            </div>

            {activeTab === "katalog" && canManageCatalog && (
              <button
                type="button"
                onClick={() => {
                  playModal(true);
                  setEditingService(null);
                  setModalOpen(true);
                }}
                className="btn-primary-gradient px-3.5 py-2 rounded-[6px] text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={14} strokeWidth={2.5} />
                <span>Yangi xizmat qo&apos;shish</span>
              </button>
            )}
          </div>

          {activeTab === "katalog" && user.role !== "xizmat_xodimi" ? (
            <div className="pms-panel p-5 flex flex-col gap-4">
              {/* Category Filter Ribbon */}
              <div
                className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b"
                style={{ borderColor: "var(--border-1)" }}
              >
                <div>
                  <h2
                    className="text-[14.5px] font-bold"
                    style={{ color: "var(--text-0)" }}
                  >
                    Mehmonxona Qo&apos;shimcha Xizmatlari Katalogi
                  </h2>
                  <p
                    className="text-[11px] mt-0.5"
                    style={{ color: "var(--text-3)" }}
                  >
                    {canManageCatalog
                      ? "Ommaviy saytda ko'rsatish tugmasi orqali veb-sayt vitrinasini boshqaring"
                      : "Xizmat narxlari va ommaviy sayt ko'rinishi (tahrirlash faqat Administrator uchun)"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {["Barchasi", ...SERVICE_CATEGORIES].map((cat) => {
                    const active = categoryFilter === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          playTap();
                          setCategoryFilter(cat);
                        }}
                        className="px-2.5 py-1.5 rounded-[6px] border text-[11px] cursor-pointer"
                        style={{
                          background: active
                            ? "var(--bg-selected)"
                            : "var(--bg-control)",
                          borderColor: active
                            ? "var(--border-2)"
                            : "var(--border-1)",
                          color: active ? "var(--text-0)" : "var(--text-2)",
                          fontWeight: active ? 600 : 500,
                        }}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Services Table */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[12px]">
                  <thead>
                    <tr>
                      {[
                        "Xizmat Nomi",
                        "Kategoriya",
                        "Narxi",
                        "Ommaviy Saytda Ko'rsatish",
                        "Katalog Holati",
                        "Amal",
                      ].map((h) => (
                        <th
                          key={h}
                          className="text-left px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.06em] border-b whitespace-nowrap"
                          style={{
                            color: "var(--text-3)",
                            borderColor: "var(--border-1)",
                            background: "var(--bg-table-head)",
                          }}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-10 text-center text-[12px]"
                          style={{ color: "var(--text-3)" }}
                        >
                          Xizmatlar yuklanmoqda...
                        </td>
                      </tr>
                    ) : filteredServices.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-10 text-center text-[12px]"
                          style={{ color: "var(--text-3)" }}
                        >
                          Xizmatlar topilmadi
                        </td>
                      </tr>
                    ) : (
                      filteredServices.map((svc) => (
                        <tr
                          key={svc.id}
                          className="border-b transition-colors hover:bg-[var(--bg-row-hover)]"
                          style={{ borderColor: "var(--border-1)" }}
                        >
                          <td className="px-3 py-3">
                            <span
                              className="font-semibold"
                              style={{ color: "var(--text-0)" }}
                            >
                              {svc.name}
                            </span>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <StatusPill label={svc.category} tone="bosh" />
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <strong style={{ color: "var(--text-0)" }}>
                              {formatSom(svc.price)}
                            </strong>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <button
                                type="button"
                                role="switch"
                                aria-checked={svc.show_on_public_site}
                                disabled={!canManageCatalog || togglingId === svc.id}
                                onClick={() => void handleTogglePublicSite(svc)}
                                title={
                                  canManageCatalog
                                    ? "Ommaviy saytda ko'rsatishni almashtirish"
                                    : "Faqat Administrator o'zgartira oladi"
                                }
                                className="w-10 h-5 rounded-full p-0.5 transition-colors flex items-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                style={{
                                  background: svc.show_on_public_site
                                    ? "var(--primary)"
                                    : "var(--bg-control)",
                                  border: "1px solid var(--border-2)",
                                }}
                              >
                                <span
                                  className="w-3.5 h-3.5 rounded-full transition-transform"
                                  style={{
                                    background: svc.show_on_public_site
                                      ? "var(--btn-primary-text)"
                                      : "var(--switch-knob-off)",
                                    transform: svc.show_on_public_site
                                      ? "translateX(18px)"
                                      : "translateX(2px)",
                                  }}
                                />
                              </button>
                              <span
                                className="text-[11px]"
                                style={{
                                  color: svc.show_on_public_site
                                    ? "var(--text-0)"
                                    : "var(--text-3)",
                                }}
                              >
                                {svc.show_on_public_site
                                  ? "Saytda ko'rinadi"
                                  : "Ichki xizmat"}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <button
                              type="button"
                              disabled={!canManageCatalog || togglingId === svc.id}
                              onClick={() => void handleToggleActive(svc)}
                              className="cursor-pointer disabled:cursor-default"
                            >
                              <StatusPill
                                label={svc.is_active ? "Faol" : "Nofaol"}
                                tone={svc.is_active ? "success" : "bosh"}
                              />
                            </button>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            {canManageCatalog ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingService(svc);
                                  setModalOpen(true);
                                }}
                                className="px-2.5 py-1 rounded-[5px] border text-[11px] flex items-center gap-1 cursor-pointer"
                                style={{
                                  background: "var(--bg-control)",
                                  borderColor: "var(--border-1)",
                                  color: "var(--text-1)",
                                }}
                              >
                                <Edit3 size={11} />
                                <span>Tahrirlash</span>
                              </button>
                            ) : (
                              <span
                                className="text-[11px]"
                                style={{ color: "var(--text-3)" }}
                              >
                                Faqat ko&apos;rish
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setTaskDrawer(true)}
                className="btn-primary-gradient self-end py-2 px-4 rounded-[6px] text-[12px] font-semibold cursor-pointer transition-all active:scale-[0.98]"
              >
                {user.role === "xizmat_xodimi" ? "Smena ma'lumoti" : "Yangi vazifa"}
              </button>
              {/* Tasks List */}
              <div className="pms-panel p-5 flex flex-col gap-3">
                <div
                  className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b"
                  style={{ borderColor: "var(--border-1)" }}
                >
                  <div>
                    <h2
                      className="text-[14.5px] font-bold"
                      style={{ color: "var(--text-0)" }}
                    >
                      Xizmat Buyurtmalari va Texnik Vazifalar
                    </h2>
                    <p
                      className="text-[11px] mt-0.5"
                      style={{ color: "var(--text-3)" }}
                    >
                      Transfer, ta&apos;mir va mehmonlarga xizmat ko&apos;rsatish
                      topshiriqlari
                    </p>
                  </div>
                  <StatusPill
                    label={`${filteredTasks.length} ta vazifa`}
                    tone="info"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  {filteredTasks.map((task) => (
                    <div
                      key={task.id}
                      className="rounded-[8px] border p-3.5 flex flex-wrap items-center justify-between gap-3 transition-all hover:-translate-y-0.5 hover:shadow-md"
                      style={{
                        background: "var(--bg-card-inner)",
                        borderColor: "var(--border-1)",
                      }}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <StatusPill
                            label={task.taskType}
                            tone={
                              task.taskType === "Ta'mir" ? "warning" : "info"
                            }
                          />
                          <span
                            className="text-[12.5px] font-semibold truncate"
                            style={{ color: "var(--text-0)" }}
                          >
                            {task.title}
                          </span>
                        </div>
                        <div
                          className="text-[11px] mt-1 flex flex-wrap items-center gap-x-3 gap-y-1"
                          style={{ color: "var(--text-3)" }}
                        >
                          <span>Mas&apos;ul: {task.assigneeName}</span>
                          <span>Xona: {task.roomNumber}</span>
                          <span>{formatUzDate(task.createdAt)}</span>
                        </div>
                      </div>

                      {task.status === "bajarildi" ? (
                        <StatusPill label="Bajarildi" tone="success" />
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleCompleteTask(task)}
                          className="px-3 py-1.5 rounded-[6px] border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer"
                          style={{
                            background: "var(--primary-subtle)",
                            borderColor: "var(--primary-border)",
                            color: "var(--text-0)",
                          }}
                        >
                          <CheckCircle2 size={13} />
                          <span>Bajarildi deb belgilash</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <SlideOverDrawer
                open={taskDrawer}
                onClose={() => setTaskDrawer(false)}
                title="Xizmat vazifasi"
                width="md"
              >
                
                <div className="flex flex-col gap-3">
                <div
                  className="pb-3 border-b"
                  style={{ borderColor: "var(--border-1)" }}
                >
                  <h3
                    className="text-[14px] font-bold"
                    style={{ color: "var(--text-0)" }}
                  >
                    {user.role === "xizmat_xodimi"
                      ? "Mening vazifalarim"
                      : "Yangi Vazifa Biriktirish"}
                  </h3>
                  <p
                    className="text-[11px] mt-0.5"
                    style={{ color: "var(--text-3)" }}
                  >
                    {user.role === "xizmat_xodimi"
                      ? "Sizga biriktirilgan topshiriqlarni bajarib belgilang"
                      : "Texnik, haydovchi yoki yuk tashuvchiga topshiriq yuborish"}
                  </p>
                </div>

                {user.role === "xizmat_xodimi" ? (
                  <div
                    className="rounded-[8px] border p-3.5 text-[12px] flex flex-col gap-2"
                    style={{
                      background: "var(--bg-card-inner)",
                      borderColor: "var(--border-1)",
                    }}
                  >
                    <div style={{ color: "var(--text-1)" }}>
                      Xodim: <strong>{user.fullName}</strong>
                    </div>
                    <div style={{ color: "var(--text-2)" }}>
                      Login: @{user.login}
                    </div>
                    <div className="text-[11px]" style={{ color: "var(--text-3)" }}>
                      Har bir bajarilgan topshiriq avtomatik ravishda tizim
                      tarixida qayd etiladi.
                    </div>
                  </div>
                ) : (
                  <form
                    onSubmit={handleCreateTask}
                    className="flex flex-col gap-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="flex flex-col gap-1">
                        <label
                          className="text-[10px] font-semibold uppercase tracking-[0.06em]"
                          style={{ color: "var(--text-2)" }}
                        >
                          Vazifa Turi
                        </label>
                        <CustomSelect
                          value={newTaskType}
                          onChange={(val) =>
                            setNewTaskType(
                              val as ServiceTaskItem["taskType"]
                            )
                          }
                          options={[
                            { value: "Xizmat", label: "Xizmat" },
                            { value: "Transfer", label: "Transfer" },
                            { value: "Yetkazish", label: "Yuk yetkazish" },
                            { value: "Ta'mir", label: "Ta'mir" },
                          ]}
                          ariaLabel="Vazifa Turi"
                        />
                      </div>

                      <div className="flex flex-col gap-1">
                        <label
                          className="text-[10px] font-semibold uppercase tracking-[0.06em]"
                          style={{ color: "var(--text-2)" }}
                        >
                          Xona
                        </label>
                        <CustomSelect
                          value={newTaskRoom}
                          onChange={setNewTaskRoom}
                          options={rooms.map((r) => ({
                            value: r.id,
                            label: `${r.room_number}-xona (${r.category})`,
                          }))}
                          ariaLabel="Xona"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label
                        className="text-[10px] font-semibold uppercase tracking-[0.06em]"
                        style={{ color: "var(--text-2)" }}
                      >
                        Mas&apos;ul Xodim
                      </label>
                      <CustomSelect
                        value={newTaskAssignee}
                        onChange={setNewTaskAssignee}
                        options={[
                          { value: "", label: "Tayinlanmagan" },
                          ...serviceStaff.map((st) => ({
                            value: st.id,
                            label: st.full_name,
                          })),
                        ]}
                        ariaLabel="Mas'ul Xodim"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between">
                        <label
                          className="text-[10px] font-semibold uppercase tracking-[0.06em]"
                          style={{ color: "var(--text-2)" }}
                        >
                          Topshiriq Tafsiloti
                        </label>
                        <span
                          className="text-[10px]"
                          style={{ color: "var(--text-3)" }}
                        >
                          {newTaskTitle.length} / 180
                        </span>
                      </div>
                      <input
                        type="text"
                        value={newTaskTitle}
                        onChange={(e) =>
                          setNewTaskTitle(limitNoteLength(e.target.value, 180))
                        }
                        placeholder="Masalan: Konditsioner filtrini tekshirish"
                        className="pms-input w-full"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={!newTaskTitle.trim()}
                      className="btn-primary-gradient py-2 px-4 rounded-[6px] text-[12px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Vazifani Yuborish
                    </button>
                  </form>
                )}
              </div>
              </SlideOverDrawer>

            </div>
          )}

          {activeTab === "sorovlar" && (
            <div className="pms-panel p-4 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b" style={{ borderColor: "var(--border-1)" }}>
                <h2 className="text-[14.5px] font-bold" style={{ color: "var(--text-0)" }}>
                  Mijoz Xizmat So&apos;rovlari
                </h2>
                <span className="text-[11px]" style={{ color: "var(--text-3)" }}>
                  Jami {serviceRequests.length} ta so&apos;rov
                </span>
              </div>

              {serviceRequests.length === 0 ? (
                <div className="text-[12px] py-8 text-center" style={{ color: "var(--text-3)" }}>
                  Mijozlardan xizmat so&apos;rovlari mavjud emas.
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {serviceRequests.map((sr) => (
                    <div
                      key={sr.id}
                      className="p-3.5 rounded-[8px] border flex flex-col gap-2 text-[12px] transition-all hover:-translate-y-0.5 hover:shadow-md"
                      style={{
                        background: "var(--bg-card-inner)",
                        borderColor: "var(--border-1)",
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <strong style={{ color: "var(--text-0)" }}>
                            {sr.service_name_snapshot}
                          </strong>{" "}
                          <span style={{ color: "var(--text-2)" }}>
                            × {sr.quantity} ·{" "}
                            {formatSom(
                              (sr.proposed_price ?? sr.unit_price_snapshot) *
                                sr.quantity
                            )}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {sr.charge_recorded && (
                            <StatusPill label="Hisobga yozilgan" tone="info" />
                          )}
                          {sr.price_consent_status !== "kerak_emas" && (
                            <StatusPill
                              label={`Narx roziligi: ${sr.price_consent_status}`}
                              tone={
                                sr.price_consent_status === "rozilik_berildi"
                                  ? "success"
                                  : sr.price_consent_status === "rad_etildi"
                                  ? "danger"
                                  : "warning"
                              }
                            />
                          )}
                          <StatusPill
                            label={sr.status}
                            tone={
                              sr.status === "bajarildi"
                                ? "success"
                                : sr.status === "tasdiqlangan"
                                ? "info"
                                : sr.status === "rad_etilgan" ||
                                  sr.status === "bekor_qilingan"
                                ? "danger"
                                : "warning"
                            }
                          />
                        </div>
                      </div>

                      {sr.guest_note && (
                        <div className="text-[11px]" style={{ color: "var(--text-2)" }}>
                          Mijoz izohi: {sr.guest_note}
                        </div>
                      )}
                      {sr.rejection_reason && (
                        <div className="text-[11px]" style={{ color: "var(--danger-text)" }}>
                          Rad etish sababi: {sr.rejection_reason}
                        </div>
                      )}

                      {(sr.status === "yangi" || sr.status === "tasdiqlangan") && (
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t" style={{ borderColor: "var(--border-1)" }}>
                          {sr.status === "yangi" && (
                            <>
                              {user.role !== "xizmat_xodimi" && (
                              <input
                                type="text"
                                inputMode="numeric"
                                value={
                                  reqProposedPrices[sr.id] !== undefined
                                    ? formatSom(reqProposedPrices[sr.id], false)
                                    : ""
                                }
                                onChange={(e) =>
                                  setReqProposedPrices((prev) => ({
                                    ...prev,
                                    [sr.id]: sanitizePositiveAmount(e.target.value, 12),
                                  }))
                                }
                                placeholder={`Yangi narx (hozir: ${formatSom(sr.unit_price_snapshot, false)})`}
                                className="pms-input w-full sm:w-48 text-[11px] font-mono py-1"
                              />
                              )}
                              <input
                                type="text"
                                value={reqNotes[sr.id] ?? ""}
                                onChange={(e) =>
                                  setReqNotes((prev) => ({
                                    ...prev,
                                    [sr.id]: e.target.value,
                                  }))
                                }
                                placeholder="Izoh / rad etish sababi..."
                                className="pms-input w-full sm:flex-1 text-[11px] py-1"
                              />
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => handleAcceptServiceRequest(sr)}
                                className="px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer"
                                style={{
                                  background: "var(--success-tint)",
                                  color: "var(--success-text)",
                                }}
                              >
                                Qabul qilish
                              </button>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => handleRejectServiceRequest(sr)}
                                className="px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer"
                                style={{
                                  background: "var(--danger-tint)",
                                  color: "var(--danger-text)",
                                }}
                              >
                                Rad etish
                              </button>
                            </>
                          )}
                          {sr.status === "tasdiqlangan" &&
                            sr.price_consent_status !== "rad_etildi" && (
                            <button
                              type="button"
                              disabled={
                                submitting ||
                                sr.price_consent_status === "kutilmoqda"
                              }
                              onClick={() => handleCompleteServiceRequest(sr)}
                              className="btn-primary-gradient px-3 py-1 rounded text-[11px] font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                              title={
                                sr.price_consent_status === "kutilmoqda"
                                  ? "Mijoz narxga javob berishi kutilmoqda"
                                  : undefined
                              }
                            >
                              Bajarildi deb belgilash
                            </button>
                          )}
                          {sr.status === "tasdiqlangan" &&
                            sr.price_consent_status === "rad_etildi" && (
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className="text-[11px]"
                                style={{ color: "var(--danger-text)" }}
                              >
                                Mijoz narxni rad etdi: kassaga yozilmaydi.
                              </span>
                              {user.role !== "xizmat_xodimi" && (
                                <button
                                  type="button"
                                  disabled={submitting}
                                  onClick={() => handleCancelServiceRequest(sr)}
                                  className="px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer"
                                  style={{
                                    background: "var(--danger-tint)",
                                    color: "var(--danger-text)",
                                  }}
                                >
                                  So&apos;rovni bekor qilish
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <ServiceModal
        open={modalOpen}
        initialService={editingService}
        submitting={submitting}
        onClose={() => {
          setModalOpen(false);
          setEditingService(null);
        }}
        onSave={handleSaveService}
      />
    </AppShell>
  );
}
