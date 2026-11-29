import React, { useState } from "react";
import { authService } from "../services/auth.service";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTranslation } from "react-i18next";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();
  const { login } = useAuth();
  const { t } = useTranslation();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!email || !password) {
      setError(t("auth.fillAll"));
      return;
    }

    try {
      setLoading(true);

      const data = await authService.login({ email, password });

      // 🔥 AuthContext instead of localStorage here
      login(data.user, data.token);

      if (data.user.role === "admin") {
        navigate("/admin");
      } else {
        navigate("/");
      }
    } catch (err: any) {
      const message =
        err?.response?.data?.message ||
        t("auth.loginError");

      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="er-page flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* LOGO */}
        <div className="text-center mb-6">
          <h1 className="text-3xl font-extrabold text-[#0E2A56] dark:text-[#E8F0FB]">
            <span dir="ltr" className="inline-block">
              <span className="text-[#184890] dark:text-[#6E9CD2]">ELSHARAWY</span>{" "}
              <span className="text-sky-500 dark:text-sky-400">RECOVERY</span>
            </span>
          </h1>
          <p className="text-sm text-[#5A6A85] dark:text-[#9DB6D6] mt-1">
            {t("auth.loginTitle")}
          </p>
        </div>

        <form
          onSubmit={handleLogin}
          className="er-card p-8 rounded-3xl shadow-xl"
        >
          {/* Email */}
          <input
            type="email"
            placeholder={t("auth.email")}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="er-field mb-3"
          />

          {/* Password */}
          <input
            type="password"
            placeholder={t("auth.password")}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="er-field mb-3"
          />

          {/* ERROR under fields */}
          {error && (
            <p className="text-red-500 dark:text-red-400 text-sm mb-3">
              {error}
            </p>
          )}

          {/* BUTTON */}
          <button
            type="submit"
            disabled={loading}
            className="er-btn w-full py-3 rounded-xl disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading && (
              <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
            )}

            {loading ? t("auth.loggingIn") : t("nav.login")}
          </button>

          {/* REGISTER LINK */}
          <p className="text-center mt-4 text-sm text-[#5A6A85] dark:text-[#9DB6D6]">
            {t("auth.noAccount")}{" "}
            <Link
              to="/register"
              className="text-[#184890] dark:text-[#6E9CD2] font-semibold hover:underline"
            >
              {t("nav.register")}
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
};

export default Login;
