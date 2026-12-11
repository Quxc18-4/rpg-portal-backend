import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../../api/services/auth.api';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../hooks/useLanguage';

const ERROR_MESSAGES = {
  INVALID_USERNAME_FORMAT: {
    vi: 'Tên tài khoản phải gồm 3-16 ký tự (chữ cái, số hoặc dấu _).',
    en: 'Username must be 3-16 characters (letters, numbers, or _).',
  },
  PASSWORD_TOO_SHORT: {
    vi: 'Mật khẩu phải có tối thiểu 6 ký tự.',
    en: 'Password must be at least 6 characters.',
  },
  INVALID_EMAIL_FORMAT: {
    vi: 'Địa chỉ email không hợp lệ.',
    en: 'Invalid email address format.',
  },
  USERNAME_ALREADY_EXISTS: {
    vi: 'Tên nhân vật này đã tồn tại. Vui lòng đăng nhập.',
    en: 'This username already exists. Please log in instead.',
  },
  EMAIL_ALREADY_EXISTS: {
    vi: 'Email này đã được gắn với tài khoản khác.',
    en: 'This email is already linked to another account.',
  },
};

export default function RegisterPage() {
  const { loginSuccess } = useAuth();
  const { lang } = useLanguage();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (form.password !== form.confirmPassword) {
      setErrorMsg(
        lang === 'vi'
          ? 'Mật khẩu xác nhận không khớp.'
          : 'Confirmation password does not match.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const response = await authApi.register({
        username: form.username.trim(),
        email: form.email.trim() || undefined,
        password: form.password,
      });

      const payload = response?.data || response;
      const token = payload?.token || payload?.accessToken;
      const user = payload?.user || payload?.account;

      if (!token || !user) {
        setErrorMsg('INVALID_AUTH_RESPONSE');
        return;
      }

      loginSuccess(token, user);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const rawCode = err?.response?.data?.message || err?.message || '';
      const mapped = ERROR_MESSAGES[rawCode];
      setErrorMsg(
        mapped
          ? mapped[lang] || mapped.vi
          : rawCode || (lang === 'vi' ? 'Đăng ký thất bại.' : 'Registration failed.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto mt-8 max-w-md border border-border-strong bg-surface">
      <div className="border-b border-border-strong bg-subheader px-5 py-3.5">
        <h1 className="text-base font-bold uppercase tracking-wide text-ink-primary">
          {lang === 'vi' ? 'ĐĂNG KÝ TÀI KHOẢN CỔNG THÔNG TIN' : 'REGISTER PORTAL ACCOUNT'}
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 p-5">
        {errorMsg && (
          <div className="border border-accent-crimson bg-canvas px-3 py-2 font-mono text-xs font-semibold text-accent-crimson">
            {errorMsg}
          </div>
        )}

        <div>
          <label
            htmlFor="reg-username"
            className="block font-mono text-[11px] font-semibold uppercase text-ink-secondary"
          >
            {lang === 'vi' ? 'TÊN NHÂN VẬT IN-GAME *' : 'IN-GAME USERNAME *'}
          </label>
          <input
            id="reg-username"
            type="text"
            name="username"
            autoComplete="username"
            required
            minLength={3}
            maxLength={16}
            pattern="[a-zA-Z0-9_]{3,16}"
            value={form.username}
            onChange={handleChange}
            placeholder="Kuuhaku"
            className="mt-1.5 w-full border border-border-strong bg-canvas px-3 py-2 font-mono text-xs text-ink-primary outline-none focus:bg-surface"
          />
          <p className="mt-1 font-mono text-[11px] text-ink-secondary">
            {lang === 'vi'
              ? '3-16 ký tự (chữ cái, số, dấu _). Nhập đúng tên nhân vật sẽ dùng trong game.'
              : '3-16 chars (letters, numbers, _). Match your in-game Minecraft username.'}
          </p>
        </div>

        <div>
          <label
            htmlFor="reg-email"
            className="block font-mono text-[11px] font-semibold uppercase text-ink-secondary"
          >
            {lang === 'vi' ? 'EMAIL (TÙY CHỌN)' : 'EMAIL (OPTIONAL)'}
          </label>
          <input
            id="reg-email"
            type="email"
            name="email"
            autoComplete="email"
            value={form.email}
            onChange={handleChange}
            placeholder="player@rpgrealm.net"
            className="mt-1.5 w-full border border-border-strong bg-canvas px-3 py-2 font-mono text-xs text-ink-primary outline-none focus:bg-surface"
          />
        </div>

        <div>
          <label
            htmlFor="reg-password"
            className="block font-mono text-[11px] font-semibold uppercase text-ink-secondary"
          >
            {lang === 'vi' ? 'MẬT KHẨU WEB *' : 'WEB PASSWORD *'}
          </label>
          <input
            id="reg-password"
            type="password"
            name="password"
            autoComplete="new-password"
            required
            minLength={6}
            value={form.password}
            onChange={handleChange}
            placeholder="••••••••"
            className="mt-1.5 w-full border border-border-strong bg-canvas px-3 py-2 font-mono text-xs text-ink-primary outline-none focus:bg-surface"
          />
        </div>

        <div>
          <label
            htmlFor="reg-confirm-password"
            className="block font-mono text-[11px] font-semibold uppercase text-ink-secondary"
          >
            {lang === 'vi' ? 'XÁC NHẬN MẬT KHẨU *' : 'CONFIRM PASSWORD *'}
          </label>
          <input
            id="reg-confirm-password"
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            required
            minLength={6}
            value={form.confirmPassword}
            onChange={handleChange}
            placeholder="••••••••"
            className="mt-1.5 w-full border border-border-strong bg-canvas px-3 py-2 font-mono text-xs text-ink-primary outline-none focus:bg-surface"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full border border-border-strong bg-accent-emerald px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-white hover:opacity-95 disabled:opacity-60"
        >
          {submitting
            ? lang === 'vi'
              ? 'ĐANG KHỞI TẠO...'
              : 'CREATING ACCOUNT...'
            : lang === 'vi'
            ? 'HOÀN TẤT ĐĂNG KÝ >'
            : 'COMPLETE REGISTRATION >'}
        </button>

        <div className="border-t border-border-subtle pt-3 text-center font-mono text-xs text-ink-secondary">
          {lang === 'vi' ? 'Đã có tài khoản? ' : 'Already have an account? '}
          <Link
            to="/login"
            className="font-bold text-ink-primary underline underline-offset-2 hover:text-accent-emerald"
          >
            {lang === 'vi' ? 'ĐĂNG NHẬP >' : 'SIGN IN >'}
          </Link>
        </div>
      </form>
    </div>
  );
}