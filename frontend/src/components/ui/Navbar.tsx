import React, { useEffect, useState } from "react";
import { Menu, X, Moon, Sun, User, LogOut } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../context/AuthContext";
import LanguageSwitcher from "./LanguageSwitcher";
import wLogo from "../../assets/wLogo.webp";

const Navbar: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [active, setActive] = useState("#home");

  const { user, isAuth, logout } = useAuth();
  const { t } = useTranslation();

  const links = [
    { label: t("nav.home"), href: "#home" },
    { label: t("nav.services"), href: "#services" },
    { label: t("nav.consultation"), href: "#consultation" },
  ];

  useEffect(() => {
    const saved = localStorage.getItem("theme");
    const isDark = saved === "dark";

    setDarkMode(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;

      document.documentElement.classList.toggle("dark", next);
      localStorage.setItem("theme", next ? "dark" : "light");

      return next;
    });
  };

  const handleLinkClick = (href: string) => {
    setActive(href);
    setIsOpen(false);
  };

  const linkClass = (isActive: boolean) =>
    `px-4 py-2 rounded-lg transition-all duration-300 ${
      isActive
        ? "bg-[#184890] text-white shadow-md shadow-[#184890]/25"
        : "text-[#5A6A85] dark:text-[#9DB6D6] hover:text-[#184890] dark:hover:text-[#6E9CD2] hover:bg-[#F2F7FC] dark:hover:bg-[#0F2E5C]"
    }`;

  return (
    <nav className="sticky top-0 left-0 w-full z-50 border-b border-[#DEE9F5] bg-white/85 backdrop-blur-lg shadow-sm dark:bg-[#0A1F3F]/85 dark:border-[#143C75] transition-colors duration-300">
      <div className="container mx-auto px-6">
        <div className="flex items-center justify-between h-20">
          {/* LOGO */}
          <Link to="/" className="flex items-center" dir="ltr">
            <img
              src={wLogo}
              alt="Logo"
              className="h-12 w-12 rounded-2xl object-cover"
            />
          </Link>

          {/* DESKTOP LINKS */}
          <div className="hidden md:flex items-center gap-2">
            {links.map((link) => {
              const isActive = active === link.href;

              return (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={() => setActive(link.href)}
                  className={linkClass(isActive)}
                >
                  {link.label}
                </a>
              );
            })}
          </div>

          {/* RIGHT SIDE */}
          <div className="hidden md:flex items-center gap-3">
            {/* THEME */}
            <button
              onClick={toggleDarkMode}
              aria-label={t("nav.toggleTheme")}
              className="p-2 rounded-lg border border-[#DEE9F5] dark:border-[#143C75] text-[#5A6A85] dark:text-[#9DB6D6] hover:text-[#184890] dark:hover:text-[#6E9CD2] hover:border-[#3A77B5]/50 transition-colors"
            >
              {darkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <LanguageSwitcher />

            {/* AUTH SECTION */}
            {!isAuth ? (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-lg border border-[#DEE9F5] dark:border-[#143C75] text-[#5A6A85] dark:text-[#9DB6D6] hover:text-[#184890] dark:hover:text-[#6E9CD2] hover:border-[#3A77B5]/50 transition-colors"
                >
                  {t("nav.login")}
                </Link>

                <Link
                  to="/register"
                  className="px-4 py-2 rounded-lg bg-gradient-to-l from-[#184890] to-[#3A77B5] text-white font-semibold shadow-md shadow-[#184890]/25 hover:-translate-y-0.5 transition-all"
                >
                  {t("nav.register")}
                </Link>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/profile"
                  className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#F2F7FC] dark:bg-[#0F2E5C] border border-[#DEE9F5] dark:border-[#143C75] text-[#0E2A56] dark:text-[#E8F0FB] hover:border-[#3A77B5]/50 transition-colors"
                >
                  <User size={16} />
                  {user?.name}
                </Link>

                <button
                  onClick={logout}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-500 text-white font-semibold hover:bg-red-600 transition-colors"
                >
                  <LogOut size={16} />
                  {t("nav.logout")}
                </button>
              </div>
            )}
          </div>

          {/* MOBILE BUTTONS */}
          <div className="md:hidden flex items-center gap-3 text-[#5A6A85] dark:text-[#9DB6D6]">
            <LanguageSwitcher />

            <button onClick={toggleDarkMode} aria-label={t("nav.toggleTheme")}>
              {darkMode ? <Sun /> : <Moon />}
            </button>

            <button onClick={() => setIsOpen(!isOpen)} aria-label={t("nav.menu")}>
              {isOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>

        {/* MOBILE MENU */}
        <div
          className={`md:hidden overflow-hidden transition-all duration-300 ${
            isOpen ? "max-h-96 opacity-100" : "max-h-0 opacity-0"
          }`}
        >
          <div className="flex flex-col gap-3 pb-6 pt-2">
            {links.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={() => handleLinkClick(link.href)}
                className={linkClass(active === link.href)}
              >
                {link.label}
              </a>
            ))}

            {/* AUTH MOBILE */}
            {!isAuth ? (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 border border-[#DEE9F5] dark:border-[#143C75] text-[#5A6A85] dark:text-[#9DB6D6] rounded-lg text-center"
                >
                  {t("nav.login")}
                </Link>

                <Link
                  to="/register"
                  className="px-4 py-2 bg-gradient-to-l from-[#184890] to-[#3A77B5] text-white font-semibold rounded-lg text-center"
                >
                  {t("nav.register")}
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/profile"
                  className="px-4 py-2 bg-[#F2F7FC] dark:bg-[#0F2E5C] border border-[#DEE9F5] dark:border-[#143C75] text-[#0E2A56] dark:text-[#E8F0FB] rounded-lg text-center"
                >
                  {t("nav.myAccount")} - {user?.name?.slice(0, 10)}
                </Link>

                <button
                  onClick={logout}
                  className="px-4 py-2 bg-red-500 text-white rounded-lg"
                >
                  {t("nav.logoutLong")}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
