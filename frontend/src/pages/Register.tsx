import React, { useState } from "react";
import axios from "axios";
import { authService } from "../services/auth.service";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

import type {
  AuthResponse,
  ApiError,
} from "../types/index";

interface RegisterForm {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
  age: string;
}

const Register = () => {
  const [form, setForm] = useState<RegisterForm>({
    name: "",
    email: "",
    password: "",
    password_confirmation: "",
    age: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();
  const { login } = useAuth();

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleRegister = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();
    setError("");

    if (
      !form.name ||
      !form.email ||
      !form.password ||
      !form.password_confirmation ||
      !form.age
    ) {
      setError("من فضلك املأ جميع الحقول");
      return;
    }

    if (form.password !== form.password_confirmation) {
      setError("كلمة المرور غير متطابقة");
      return;
    }

    try {
      setLoading(true);

      const data: AuthResponse =
        await authService.register({
          ...form,
          age: form.age,
        });

      login(data.user, data.token);

      navigate("/");
    } catch (err: unknown) {
      if (axios.isAxiosError<ApiError>(err)) {
        setError(
          err.response?.data?.message ??
            "حدث خطأ أثناء إنشاء الحساب"
        );
      } else {
        setError("حدث خطأ غير متوقع");
      }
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
            إنشاء حساب جديد
          </p>
        </div>

        <form
          onSubmit={handleRegister}
          className="er-card p-8 rounded-3xl shadow-xl"
        >
          {/* NAME */}
          <input
            name="name"
            type="text"
            placeholder="الاسم"
            value={form.name}
            onChange={handleChange}
            className="er-field mb-3"
          />

          {/* EMAIL */}
          <input
            name="email"
            type="email"
            placeholder="البريد الإلكتروني"
            value={form.email}
            onChange={handleChange}
            className="er-field mb-3"
          />

          {/* PASSWORD */}
          <input
            name="password"
            type="password"
            placeholder="كلمة المرور"
            value={form.password}
            onChange={handleChange}
            className="er-field mb-3"
          />

          {/* CONFIRM PASSWORD */}
          <input
            name="password_confirmation"
            type="password"
            placeholder="تأكيد كلمة المرور"
            value={form.password_confirmation}
            onChange={handleChange}
            className="er-field mb-3"
          />

          {/* AGE */}
          <input
            name="age"
            type="number"
            placeholder="العمر"
            value={form.age}
            max={100}
            min={1}
            onChange={handleChange}
            className="er-field mb-3"
          />

          {/* ERROR */}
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

            {loading
              ? "جاري إنشاء الحساب..."
              : "إنشاء حساب"}
          </button>

          {/* LOGIN LINK */}
          <p className="text-center mt-4 text-sm text-[#5A6A85] dark:text-[#9DB6D6]">
            لديك حساب بالفعل؟{" "}
            <Link
              to="/login"
              className="text-[#184890] dark:text-[#6E9CD2] font-semibold hover:underline"
            >
              تسجيل الدخول
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
};

export default Register;
