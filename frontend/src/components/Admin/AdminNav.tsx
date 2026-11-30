import { useState } from "react";
import { NAV } from "./adminTypes";
import type { AdminView } from "./adminTypes";
import Icon from "../ui/Icon";

const PIN_KEY = "admin-sidebar-pinned";

/** يحفظ تفضيل تثبيت القائمة الجانبية (الافتراضي: مثبتة). */
export function useSidebarPin(): [boolean, () => void] {
  const [pinned, setPinned] = useState(() => {
    try {
      return localStorage.getItem(PIN_KEY) !== "0";
    } catch {
      return true;
    }
  });
  const toggle = () =>
    setPinned((p) => {
      try {
        localStorage.setItem(PIN_KEY, p ? "0" : "1");
      } catch { /* ignore */ }
      return !p;
    });
  return [pinned, toggle];
}

function Brand({ compact }: { compact: boolean }) {
  return (
    <div className="flex items-center gap-3 h-16 px-4 border-b border-line dark:border-lined overflow-hidden">
      <div className="w-9 h-9 shrink-0 rounded-xl bg-gradient-to-br from-brand-700 to-brand-500 text-white flex items-center justify-center font-black">
        E
      </div>
      <div
        className={`min-w-0 transition-opacity duration-200 ${
          compact ? "opacity-0" : "opacity-100"
        }`}
      >
        <div className="text-sm font-black er-ink whitespace-nowrap">ELSHARAWY RECOVERY</div>
        <div className="text-[10px] er-faint">لوحة التحكم</div>
      </div>
    </div>
  );
}

// ─── Navigation ───────────────────────────────────────────────
export function Sidebar({
  view,
  onSelect,
  onLogout,
  pinned,
  onTogglePin,
}: {
  view: AdminView;
  onSelect: (v: AdminView) => void;
  onLogout: () => void;
  pinned: boolean;
  onTogglePin: () => void;
}) {
  const [hover, setHover] = useState(false);
  const expanded = pinned || hover;

  return (
    // الحاوية بتحجز عرض ثابت؛ الشريط نفسه بيتمدد فوق المحتوى وقت الـ hover
    <div
      className={`hidden lg:block shrink-0 transition-[width] duration-300 ease-out ${
        pinned ? "w-60" : "w-[72px]"
      }`}
    >
      <aside
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onFocus={() => setHover(true)}
        onBlur={() => setHover(false)}
        className={`fixed top-0 bottom-0 z-40 flex flex-col er-card border-y-0 border-s-0 transition-[width,box-shadow] duration-300 ease-out ${
          expanded ? "w-60" : "w-[72px]"
        } ${expanded && !pinned ? "shadow-2xl" : ""}`}
      >
        <Brand compact={!expanded} />

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto overflow-x-hidden">
          {NAV.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelect(item.id)}
                title={item.label}
                aria-current={active ? "page" : undefined}
                className={`w-full flex items-center gap-3 h-11 px-3.5 rounded-xl text-sm font-bold transition-colors duration-200 ${
                  active
                    ? "bg-brand-700 text-white shadow-sm"
                    : "er-muted hover:bg-soft dark:hover:bg-softd hover:text-brand-700 dark:hover:text-brand-300"
                }`}
              >
                <Icon name={item.icon} className="text-base shrink-0" />
                <span
                  className={`whitespace-nowrap transition-opacity duration-200 ${
                    expanded ? "opacity-100" : "opacity-0"
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-line dark:border-lined space-y-1">
          <button
            onClick={onTogglePin}
            aria-pressed={pinned}
            title={pinned ? "إلغاء تثبيت القائمة" : "تثبيت القائمة"}
            className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-sm font-semibold transition-colors ${
              pinned ? "text-brand-700 dark:text-brand-300 bg-brand-500/10" : "er-muted hover:bg-soft dark:hover:bg-softd"
            }`}
          >
            <Icon name="pin" className={`text-base shrink-0 transition-transform duration-300 ${pinned ? "" : "rotate-45"}`} />
            <span className={`whitespace-nowrap transition-opacity duration-200 ${expanded ? "opacity-100" : "opacity-0"}`}>
              {pinned ? "القائمة مثبتة" : "تثبيت القائمة"}
            </span>
          </button>
          <button
            onClick={onLogout}
            title="خروج"
            className="w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-sm font-semibold er-muted hover:text-red-500 hover:bg-red-500/10 transition-colors"
          >
            <Icon name="logout" className="text-base shrink-0" />
            <span className={`whitespace-nowrap transition-opacity duration-200 ${expanded ? "opacity-100" : "opacity-0"}`}>
              خروج
            </span>
          </button>
        </div>
      </aside>
    </div>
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
    <nav className="lg:hidden fixed bottom-0 right-0 left-0 z-50 er-card border-x-0 border-b-0 backdrop-blur-md flex">
      {NAV.map((item) => (
        <button
          key={item.id}
          onClick={() => onSelect(item.id)}
          aria-current={view === item.id ? "page" : undefined}
          className={`flex-1 flex flex-col items-center gap-1 py-2.5 transition-colors active:scale-95 ${
            view === item.id ? "text-brand-700 dark:text-brand-300" : "er-faint"
          }`}
        >
          <Icon name={item.icon} className="text-lg" />
          <span className="text-[9px] font-bold">{item.label}</span>
        </button>
      ))}
    </nav>
  );
}

export function TopBar({ view, onLogout }: { view: AdminView; onLogout: () => void }) {
  const cur = NAV.find((n) => n.id === view);
  return (
    <header className="lg:hidden flex items-center justify-between px-4 h-14 er-card border-x-0 border-t-0 backdrop-blur-md sticky top-0 z-40">
      <div className="text-sm font-black er-accent">ELSHARAWY RECOVERY</div>
      <span className="text-sm er-ink font-bold flex items-center gap-2">
        {cur && <Icon name={cur.icon} />} {cur?.label}
      </span>
      <button onClick={onLogout} aria-label="خروج" className="er-faint hover:text-red-500 transition-colors p-1">
        <Icon name="logout" />
      </button>
    </header>
  );
}
