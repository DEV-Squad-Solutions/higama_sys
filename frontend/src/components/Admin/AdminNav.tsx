import { NAV } from "./adminTypes";
import type { AdminView } from "./adminTypes";

// ─── Navigation ───────────────────────────────────────────────
export function Sidebar({
  view,
  onSelect,
  onLogout,
}: {
  view: AdminView;
  onSelect: (v: AdminView) => void;
  onLogout: () => void;
}) {
  return (
    <aside className="hidden lg:flex w-52 xl:w-56 flex-shrink-0 bg-[#0A1222] border-l border-[#D7E2EF] flex-col min-h-screen sticky top-0">
      <div className="px-5 py-6 border-b border-[#D7E2EF]">
        <div
          className="text-xl font-black"
          style={{
            background: "linear-gradient(135deg,#00C9A7,#F5A623)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          ELSHARAWY RECOVERY
        </div>
        <div className="text-[10px] text-gray-500 mt-0.5">لوحة التحكم</div>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {NAV.map((item) => (
          <button
            key={item.id}
            onClick={() => onSelect(item.id)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all text-right
              ${
                view === item.id
                  ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-400"
                  : "text-gray-400 hover:bg-[#EEF4FA] hover:text-ink border border-transparent"
              }`}
          >
            <span>{item.icon}</span>
            {item.label}
          </button>
        ))}
      </nav>
      <div className="p-3 border-t border-[#D7E2EF]">
        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-gray-500 hover:text-red-400 hover:bg-red-500/8 transition-all"
        >
          🚪 خروج
        </button>
      </div>
    </aside>
  );
}

export function BottomNav({
  view,
  onSelect,
}: {
  view: AdminView;
  onSelect: (v: AdminView) => void;
}) {
  return (
    <nav className="lg:hidden fixed bottom-0 right-0 left-0 z-50 bg-[#0A1222]/95 backdrop-blur-md border-t border-[#D7E2EF] flex">
      {NAV.map((item) => (
        <button
          key={item.id}
          onClick={() => onSelect(item.id)}
          className={`flex-1 flex flex-col items-center gap-1 py-2.5 transition-all active:scale-90
            ${view === item.id ? "text-emerald-400" : "text-gray-600 hover:text-gray-400"}`}
        >
          <span className="text-lg leading-none">{item.icon}</span>
          <span className="text-[9px] font-semibold">{item.label}</span>
        </button>
      ))}
    </nav>
  );
}

export function TopBar({ view, onLogout }: { view: AdminView; onLogout: () => void }) {
  const cur = NAV.find((n) => n.id === view);
  return (
    <header className="lg:hidden flex items-center justify-between px-4 py-3 border-b border-[#D7E2EF] bg-[#0A1222]/95 backdrop-blur-md sticky top-0 z-40">
      <div
        className="text-base font-black"
        style={{
          background: "linear-gradient(135deg,#00C9A7,#F5A623)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
        }}
      >
        ELSHARAWY RECOVERY
      </div>
      <span className="text-sm text-gray-300 font-semibold">
        {cur?.icon} {cur?.label}
      </span>
      <button
        onClick={onLogout}
        className="text-xs text-gray-500 hover:text-red-400 transition-colors p-1"
      >
        🚪
      </button>
    </header>
  );
}

