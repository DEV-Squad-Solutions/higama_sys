import Icon from "../ui/Icon";
import { useState } from "react";
import type { Booking, User } from "../../types";
import { Skeleton } from "./ui";

// ──────────────────────────────────────────────────────────────
// 3. USERS
// ──────────────────────────────────────────────────────────────
export default function UsersView({
  users,
  loading,
  bookings,
}: {
  users: User[];
  loading: boolean;
  bookings: Booking[];
}) {
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "admin" | "client">(
    "all",
  );

  const bookingCount = (uid: number) =>
    bookings.filter((b) => b.user_id === uid).length;

  const filtered = users
    .filter((u) => roleFilter === "all" || u.role === roleFilter)
    .filter(
      (u) =>
        !q ||
        u.name.toLowerCase().includes(q.toLowerCase()) ||
        u.email.toLowerCase().includes(q.toLowerCase()),
    );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-ink">العملاء</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            {users.length} مستخدم مسجل
          </p>
        </div>
      </div>

      <div className="flex gap-3 flex-wrap">
        {[
          {
            label: "الكل",
            val: users.length,
            color: "text-ink",
            f: "all" as const,
          },
          {
            label: "عملاء",
            val: users.filter((u) => u.role === "client").length,
            color: "text-blue-400",
            f: "client" as const,
          },
          {
            label: "أدمن",
            val: users.filter((u) => u.role === "admin").length,
            color: "text-amber-400",
            f: "admin" as const,
          },
        ].map((c) => (
          <button
            key={c.f}
            onClick={() => setRoleFilter(c.f)}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all active:scale-95
              ${
                roleFilter === c.f
                  ? "bg-soft border-brand-200 text-ink"
                  : "bg-page border-line text-gray-500 hover:border-linestrong"
              }`}
          >
            {c.label}{" "}
            <span className={`font-black ml-1 ${c.color}`}>{c.val}</span>
          </button>
        ))}
      </div>

      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="بحث بالاسم أو البريد..."
        className="bg-white border border-linestrong rounded-xl px-4 py-2 text-sm text-ink placeholder-gray-600 focus:outline-none focus:border-emerald-500/60 w-full sm:w-64 transition-colors"
      />

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {Array(4)
            .fill(0)
            .map((_, i) => (
              <Skeleton key={i} cls="h-24" />
            ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filtered.length === 0 ? (
            <div className="col-span-2 text-center py-12 text-gray-500 text-sm bg-soft border border-line rounded-2xl">
              لا توجد نتائج
            </div>
          ) : (
            filtered.map((u, i) => (
              <div
                key={u.id}
                style={{ animationDelay: `${i * 40}ms` }}
                className="flex items-center gap-4 bg-white border border-line rounded-2xl px-4 py-3.5 hover:border-white/18 transition-all duration-300 animate-[fadeIn_.4s_ease_both]"
              >
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center text-base font-black text-white flex-shrink-0">
                  {u.name[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-ink text-sm truncate">
                    {u.name}
                  </div>
                  <div className="text-xs text-gray-500 truncate">
                    {u.email}
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        u.role === "admin"
                          ? "text-amber-400 bg-amber-500/15 border-amber-500/30"
                          : "text-blue-400  bg-blue-500/15  border-blue-500/30"
                      }`}
                    >
                      {u.role === "admin" ? <><Icon name="crown" /> أدمن</> : <><Icon name="user" /> عميل</>}
                    </span>
                    <span className="text-[10px] text-gray-600">
                      {bookingCount(u.id)} حجز
                    </span>
                  </div>
                </div>
                <div className="text-xs text-gray-600 text-left flex-shrink-0">
                  {new Date(u.created_at).toLocaleDateString("ar-SA", {
                    month: "short",
                    year: "numeric",
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

