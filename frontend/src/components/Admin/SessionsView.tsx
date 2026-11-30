import Icon from "../ui/Icon";
import { useState } from "react";
import type { TherapySession } from "../../types";
import { Skeleton, ConfirmDialog } from "./ui";

// ──────────────────────────────────────────────────────────────
// 4. SESSIONS — إضافة + تعديل + حذف + تفعيل/تعطيل
// ──────────────────────────────────────────────────────────────

interface SessionFormData {
  name: string;
  name_ar: string;
  description: string;
  duration_minutes: number;
  price: number;
  is_active: boolean;
  iconFile: File | null;
}

const EMPTY_FORM: SessionFormData = {
  name: "",
  name_ar: "",
  description: "",
  duration_minutes: 60,
  price: 0,
  is_active: true,
  iconFile: null,
};

// Icon picker shared component
function IconPicker({
  iconFile,
  iconPreview,
  existingIcon,
  onFileChange,
}: {
  iconFile: File | null;
  iconPreview: string | null;
  existingIcon?: string | null;
  onFileChange: (file: File, preview: string) => void;
}) {
  return (
    <div className="sm:col-span-2">
      <div className="text-xs text-gray-500 mb-2">الأيقونة</div>
      <div className="flex items-center gap-3">
        <label className="flex-1 cursor-pointer">
          <div className="w-full bg-page border border-linestrong border-dashed rounded-xl px-3 py-3 text-sm text-gray-500 text-center hover:border-brand-200 hover:bg-soft transition-all">
            {iconFile ? (
              <span className="text-ink text-xs">{iconFile.name}</span>
            ) : (
              <span>اضغط لاختيار صورة</span>
            )}
          </div>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              onFileChange(file, URL.createObjectURL(file));
            }}
          />
        </label>
        {(iconPreview || existingIcon) && (
          <img
            src={iconPreview ?? existingIcon ?? ""}
            alt="preview"
            className="w-14 h-14 rounded-xl object-cover border border-linestrong flex-shrink-0 shadow-lg"
          />
        )}
      </div>
    </div>
  );
}

// Session form fields (shared between add & edit)
function SessionFormFields({
  form,
  onChange,
}: {
  form: SessionFormData;
  onChange: (
    field: keyof SessionFormData,
    value: string | number | boolean | File | null,
  ) => void;
}) {
  const fields = [
    {
      label: "الاسم بالعربي *",
      field: "name_ar" as const,
      ph: "مثال: حجامة علاجية",
    },
    {
      label: "الاسم بالإنجليزي",
      field: "name" as const,
      ph: "Cupping Therapy",
    },
    {
      label: "السعر (ج.م) *",
      field: "price" as const,
      ph: "250",
      type: "number",
    },
    {
      label: "المدة (دقيقة)",
      field: "duration_minutes" as const,
      ph: "60",
      type: "number",
    },
  ];

  return (
    <>
      {fields.map((f) => (
        <div key={f.field}>
          <div className="text-xs text-gray-500 mb-1.5">{f.label}</div>
          <input
            type={f.type ?? "text"}
            value={form[f.field] as string | number}
            placeholder={f.ph}
            onChange={(e) =>
              onChange(
                f.field,
                f.type === "number" ? +e.target.value : e.target.value,
              )
            }
            className="w-full bg-page border border-linestrong rounded-xl px-3 py-2.5 text-sm text-ink placeholder-gray-600 focus:outline-none focus:border-emerald-500/60 transition-colors"
          />
        </div>
      ))}
      <div className="sm:col-span-2">
        <div className="text-xs text-gray-500 mb-1.5">الوصف</div>
        <textarea
          value={form.description}
          rows={2}
          placeholder="وصف مختصر للخدمة..."
          onChange={(e) => onChange("description", e.target.value)}
          className="w-full bg-page border border-linestrong rounded-xl px-3 py-2.5 text-sm text-ink placeholder-gray-600 focus:outline-none focus:border-emerald-500/60 resize-none transition-colors"
        />
      </div>
    </>
  );
}

export default function SessionsView({
  sessions,
  loading,
  onToggle,
  onDelete,
  onCreate,
  onUpdate,
}: {
  sessions: TherapySession[];
  loading: boolean;
  onToggle: (id: number, v: boolean) => void;
  onDelete: (id: number) => void;
  onCreate: (data: FormData) => void;
  onUpdate: (id: number, data: FormData) => void;
}) {
  // ── Add state ──
  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState<SessionFormData>(EMPTY_FORM);
  const [addPreview, setAddPreview] = useState<string | null>(null);
  const [addSaving, setAddSaving] = useState(false);

  // ── Edit state ──
  const [editing, setEditing] = useState<TherapySession | null>(null);
  const [editForm, setEditForm] = useState<SessionFormData>(EMPTY_FORM);

  const [editPreview, setEditPreview] = useState<string | null>(null);
  const [editSaving, setEditSaving] = useState(false);

  // ── Delete confirm ──
  const [confirm, setConfirm] = useState<number | null>(null);

  // ── Helpers ──
  const updateAddForm = (field: keyof SessionFormData, val: any) =>
    setAddForm((p) => ({ ...p, [field]: val }));
  const updateEditForm = (field: keyof SessionFormData, val: any) =>
    setEditForm((p) => ({ ...p, [field]: val }));

  const buildFormData = (form: SessionFormData): FormData => {
    const fd = new FormData();
    fd.append("name", form.name);
    fd.append("name_ar", form.name_ar);
    fd.append("description", form.description);
    fd.append("price", String(form.price));
    fd.append("duration_minutes", String(form.duration_minutes));
    fd.append("icon", form.iconFile);
    return fd;
  };

  const handleAdd = async () => {
    if (!addForm.name_ar || !addForm.price) return;
    setAddSaving(true);
    try {
      await onCreate(buildFormData(addForm));
      setShowAdd(false);
      setAddForm(EMPTY_FORM);
      setAddPreview(null);
    } finally {
      setAddSaving(false);
    }
  };

  const openEdit = (s: TherapySession) => {
    setEditing(s);
    setEditForm({
      name: s.name ?? "",
      name_ar: s.name_ar ?? "",
      description: s.description ?? "",
      duration_minutes: s.duration_minutes ?? 60,
      price: s.price ?? 0,
      is_active: s.is_active,
      iconFile: s.icon_file ?? null,
    });
    setEditPreview(null);
  };

  const handleEdit = async () => {
    if (!editing) return;
    setEditSaving(true);
    try {
      await onUpdate(editing.id, buildFormData(editForm));
      setEditing(null);
      setEditPreview(null);
    } finally {
      setEditSaving(false);
    }
  };

  // Render icon preview in card
  const renderCardIcon = (s: TherapySession) => {
    if (!s.icon) return <span>{s.name_ar.slice(0, 1).toUpperCase()}</span>;
    if (s.icon.length <= 2 && !s.icon.includes("/"))
      return <span className="text-xl">{s.icon}</span>;
    return (
      <img
        src={s.icon_url}
        alt={s.name_ar}
        className="w-6 h-6 object-contain"
      />
    );
  };

  return (
    <div className="space-y-5">
      {/* ── Confirm delete dialog ── */}
      {confirm !== null && (
        <ConfirmDialog
          title="حذف الخدمة؟"
          body="سيتم حذف هذه الخدمة نهائياً. الحجوزات المرتبطة بها ستبقى."
          onConfirm={() => {
            onDelete(confirm);
            setConfirm(null);
          }}
          onCancel={() => setConfirm(null)}
        />
      )}

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-ink">الخدمات</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            {sessions.length} خدمة مسجلة
          </p>
        </div>
        <button
          onClick={() => {
            setShowAdd((p) => !p);
            setEditing(null);
          }}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-xs border transition-all active:scale-95
            ${
              showAdd
                ? "bg-page border-linestrong text-gray-400 hover:bg-soft"
                : "bg-emerald-500/15 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25"
            }`}
        >
          {showAdd ? <><Icon name="close" /> إغلاق</> : "+ إضافة خدمة"}
        </button>
      </div>

      {/* ══════════════════════════════════════════════
          ADD FORM
      ══════════════════════════════════════════════ */}
      {showAdd && (
        <div className="bg-white border border-emerald-500/20 rounded-2xl p-4 sm:p-6 animate-[fadeIn_.25s_ease] shadow-xl shadow-emerald-500/5">
          <div className="flex items-center gap-2 mb-5">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/20 flex items-center justify-center text-sm">
              <Icon name="plus" />
            </div>
            <h3 className="text-sm font-bold text-ink">خدمة جديدة</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            <SessionFormFields form={addForm} onChange={updateAddForm} />
            <IconPicker
              iconFile={addForm.iconFile}
              iconPreview={addPreview}
              onFileChange={(file, preview) => {
                updateAddForm("iconFile", file);
                setAddPreview(preview);
              }}
            />
          </div>

          <div className="flex gap-3 pt-2 border-t border-line">
            <button
              onClick={() => {
                setShowAdd(false);
                setAddForm(EMPTY_FORM);
                setAddPreview(null);
              }}
              className="px-4 py-2.5 rounded-xl border border-linestrong text-sm text-gray-400 hover:text-ink transition-all active:scale-95"
            >
              إلغاء
            </button>
            <button
              onClick={handleAdd}
              disabled={addSaving || !addForm.name_ar || !addForm.price}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-bold text-sm disabled:opacity-50 hover:-translate-y-0.5 transition-all active:scale-95 flex items-center gap-2 shadow-lg shadow-emerald-500/20"
            >
              {addSaving ? (
                <>
                  <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                  جاري الحفظ...
                </>
              ) : (
                <><Icon name="save" /> حفظ الخدمة</>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════
          EDIT FORM
      ══════════════════════════════════════════════ */}
      {editing && (
        <div className="bg-white border border-blue-500/20 rounded-2xl p-4 sm:p-6 animate-[fadeIn_.25s_ease] shadow-xl shadow-blue-500/5">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-blue-500/20 flex items-center justify-center text-sm">
                <Icon name="edit" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-ink">تعديل الخدمة</h3>
                <p className="text-xs text-gray-500">{editing.name_ar}</p>
              </div>
            </div>
            <button
              onClick={() => {
                setEditing(null);
                setEditPreview(null);
              }}
              className="w-7 h-7 rounded-lg bg-page border border-linestrong flex items-center justify-center text-gray-500 hover:text-ink hover:border-brand-200 transition-all text-xs"
            >
              <Icon name="close" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            <SessionFormFields form={editForm} onChange={updateEditForm} />
            <IconPicker
              iconFile={editForm.iconFile}
              iconPreview={editPreview}
              existingIcon={editing.icon}
              onFileChange={(file, preview) => {
                updateEditForm("iconFile", file);
                setEditPreview(preview);
              }}
            />
          </div>

          <div className="flex gap-3 pt-2 border-t border-line">
            <button
              onClick={() => {
                setEditing(null);
                setEditPreview(null);
              }}
              className="px-4 py-2.5 rounded-xl border border-linestrong text-sm text-gray-400 hover:text-ink transition-all active:scale-95"
            >
              إلغاء
            </button>
            <button
              onClick={handleEdit}
              disabled={editSaving || !editForm.name_ar || !editForm.price}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 text-white font-bold text-sm disabled:opacity-50 hover:-translate-y-0.5 transition-all active:scale-95 flex items-center gap-2 shadow-lg shadow-blue-500/20"
            >
              {editSaving ? (
                <>
                  <span className="w-4 h-4 border-2 border-brand-200 border-t-white rounded-full animate-spin" />
                  جاري الحفظ...
                </>
              ) : (
                <><Icon name="save" /> حفظ التعديلات</>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════
          SESSIONS GRID
      ══════════════════════════════════════════════ */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {Array(4)
            .fill(0)
            .map((_, i) => (
              <Skeleton key={i} cls="h-44" />
            ))}
        </div>
      ) : sessions.length === 0 ? (
        <div className="text-center py-16 bg-soft border border-line rounded-2xl">
          <div className="text-4xl mb-3"><Icon name="sessions" /></div>
          <p className="text-gray-400 text-sm font-semibold">
            لا توجد خدمات بعد
          </p>
          <p className="text-gray-600 text-xs mt-1">
            أضف أول خدمة من الزر أعلاه
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {sessions.map((s, i) => {
            const isBeingEdited = editing?.id === s.id;
            return (
              <div
                key={s.id}
                style={{ animationDelay: `${i * 50}ms` }}
                className={`bg-white border rounded-2xl p-4 sm:p-5 transition-all duration-300 group animate-[fadeIn_.4s_ease_both]
                  ${
                    isBeingEdited
                      ? "border-blue-500/40 ring-1 ring-blue-500/20"
                      : s.is_active
                        ? "border-line hover:border-white/18"
                        : "border-line opacity-60"
                  }`}
              >
                {/* Card top */}
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    {/* Icon */}
                    <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-xl transition-transform duration-300 group-hover:scale-110 flex-shrink-0">
                      {renderCardIcon(s)}
                    </div>
                    <div>
                      <div className="font-bold text-ink text-sm">
                        {s.name_ar}
                      </div>
                      {s.name && (
                        <div className="text-xs text-gray-600">{s.name}</div>
                      )}
                      <div className="text-xs text-gray-500 mt-0.5">
                        {s.duration_minutes} دقيقة
                      </div>
                    </div>
                  </div>

                  {/* Controls */}
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {/* Toggle active */}
                    <button
                      title={s.is_active ? "تعطيل" : "تفعيل"}
                      onClick={() => onToggle(s.id, !s.is_active)}
                      className={`relative w-9 h-[18px] rounded-full transition-all duration-300 flex-shrink-0
                        ${s.is_active ? "bg-emerald-500" : "bg-soft"}`}
                    >
                      <span
                        className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white shadow transition-all duration-300
                        ${s.is_active ? "right-0.5" : "left-0.5"}`}
                      />
                    </button>

                    {/* Edit */}
                    <button
                      title="تعديل"
                      onClick={() => {
                        setShowAdd(false);
                        if (isBeingEdited) {
                          setEditing(null);
                          setEditPreview(null);
                        } else openEdit(s);
                        // scroll form into view
                        setTimeout(
                          () => window.scrollTo({ top: 0, behavior: "smooth" }),
                          50,
                        );
                      }}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm transition-all active:scale-90
                        ${
                          isBeingEdited
                            ? "bg-blue-500/20 border border-blue-500/40 text-blue-400"
                            : "bg-page border border-line text-gray-500 hover:text-blue-400 hover:border-blue-500/30"
                        }`}
                    >
                      <Icon name="edit" />
                    </button>

                    {/* Delete */}
                    <button
                      title="حذف"
                      onClick={() => setConfirm(s.id)}
                      className="w-7 h-7 rounded-lg bg-page border border-line flex items-center justify-center text-sm text-gray-600 hover:text-red-400 hover:border-red-500/30 transition-all active:scale-90"
                    >
                      <Icon name="trash" />
                    </button>
                  </div>
                </div>

                {/* Description */}
                <p className="text-xs text-gray-500 mb-3 leading-relaxed line-clamp-2 min-h-[2rem]">
                  {s.description ?? "—"}
                </p>

                {/* Footer */}
                <div className="flex items-center justify-between pt-3 border-t border-line">
                  <span className="text-base font-black text-emerald-400">
                    {s.price.toLocaleString()}{" "}
                    <span className="text-xs font-normal text-gray-500">
                      ج.م
                    </span>
                  </span>
                  <span
                    className={`text-[11px] px-2.5 py-1 rounded-full border font-bold transition-colors
                    ${
                      s.is_active
                        ? "text-emerald-400 bg-emerald-500/15 border-emerald-500/30"
                        : "text-gray-500 bg-page border-linestrong"
                    }`}
                  >
                    {s.is_active ? <><Icon name="check" /> نشطة</> : "معطلة"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

