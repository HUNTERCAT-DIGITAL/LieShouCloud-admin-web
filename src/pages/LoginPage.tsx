/**
 * 管理后台 · 登录页（端自身骨架 · 登录态来自 core-web useAuthStore）.
 *
 * 能力：密码登录（记住密码）/ 短信验证码登录 / 忘记密码（短信验证码重置）/ 注册账号（内嵌 tab · edition.login.registerPath + 客户包 RegisterForm）/ 登录后按 `?redirect=` 回跳（safeRedirect 校验站内路径）。
 * 单租户部署（login.hideTenantInput）隐藏租户框，固定 edition.tenantCode。
 */
import { useEffect, useMemo, useState, type ComponentType, type FormEvent } from 'react';
import { Button, Input, Modal, Segmented, Spin } from 'antd';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  loginWithCode,
  resetPassword,
  sendCode,
  useAuthStore,
} from '@lieshoucloud/core-web';

import { t } from '@lieshoucloud/i18n';

import { getEdition } from '../config/editions';
import { safeRedirect } from '../router/requireAuth';
import { loginErrorMessage } from '../utils/loginErrorMessage';

// 客户注册表单模块（客户 edition 提供 RegisterForm；generic 无则 HAS_REGISTER_FORM=false，不启用注册 tab）
// 与 ProjectSwitcher/SettingsPage 同款 glob 检测——动态加载消除编译期硬依赖，generic 构建无客户包仍可编译。
// 注意相对路径：本文件位于 src/pages/，包仓库在其 ../../../packages（SettingsPage 同款）；
// ProjectSwitcher 位于 src/components/ 用 ../packages。
const REGISTER_FORM_MODULES = import.meta.glob('../../../packages/*/src/pages/RegisterForm*');
const HAS_REGISTER_FORM = Object.keys(REGISTER_FORM_MODULES).length > 0;

/** 客户包 RegisterForm 的结构化 props（跨仓无共享类型，按需最小契约） */
interface RegisterFormProps {
  onRegistered?: () => void;
  subtitle?: string;
}

/** 记住密码（明文存 localStorage，仅「记住密码」勾选时） */
const REMEMBER_KEY = 'lieshoucloud:remember';

interface RememberData {
  account: string;
  password: string;
}

function readRemember(): RememberData | null {
  try {
    const raw = localStorage.getItem(REMEMBER_KEY);
    return raw ? (JSON.parse(raw) as RememberData) : null;
  } catch {
    return null;
  }
}

export default function LoginPage() {
  const edition = getEdition();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = safeRedirect(searchParams.get('redirect'));
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const login = useAuthStore((s) => s.login);
  const setSession = useAuthStore((s) => s.setSession);

  const hideTenantInput = edition.login?.hideTenantInput === true;
  const [tenantCode, setTenantCode] = useState(edition.tenantCode ?? 'default');

  // 登录模式
  const [mode, setMode] = useState<'password' | 'sms' | 'register'>('password');

  // 注册 tab 开关：客户包存在 RegisterForm 且 edition.login.registerPath 非空（客户 extra 注入 '/register'）
  const registerEnabled = HAS_REGISTER_FORM && !!edition.login?.registerPath;
  // 注册表单懒加载（动态 import；首次切到注册 tab 时加载，加载中 Spin）
  const [RegisterFormCtor, setRegisterFormCtor] = useState<ComponentType<RegisterFormProps> | null>(null);

  // 记住密码
  const saved = useMemo(() => readRemember(), []);
  const [remember, setRemember] = useState(saved !== null);
  const [account, setAccount] = useState(saved?.account ?? '');
  const [password, setPassword] = useState(saved?.password ?? '');

  // 验证码登录
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [countdown, setCountdown] = useState(0);

  // 忘记密码
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotPhone, setForgotPhone] = useState('');
  const [forgotCode, setForgotCode] = useState('');
  const [forgotPassword, setForgotPassword] = useState('');
  const [forgotCountdown, setForgotCountdown] = useState(0);

  const [error, setError] = useState<string | null>(null);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [entering, setEntering] = useState(false);

  // 倒计时（hooks 必须在 early return 之前，否则登录后 hooks 数量变化 → React 报错白屏）
  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => setCountdown((c) => c - 1), 1000);
    return () => clearInterval(timer);
  }, [countdown]);
  useEffect(() => {
    if (forgotCountdown <= 0) return;
    const timer = setInterval(() => setForgotCountdown((c) => c - 1), 1000);
    return () => clearInterval(timer);
  }, [forgotCountdown]);

  // 切到注册 tab → 懒加载客户包 RegisterForm（无匹配模块/已加载则跳过）
  useEffect(() => {
    if (mode !== 'register' || RegisterFormCtor) return;
    const path = Object.keys(REGISTER_FORM_MODULES)[0];
    if (!path) return;
    REGISTER_FORM_MODULES[path]()
      .then((m) => {
        const Ctor = (m as { default?: ComponentType<RegisterFormProps> } | null)?.default;
        // 空值防御：模块缺 default / 加载异常产物时不置入，保持 Spin 分支（避免渲染期未知组件）
        if (Ctor) setRegisterFormCtor(() => Ctor);
      })
      .catch(() => {});
  }, [mode, RegisterFormCtor]);

  if (isAuthenticated && !entering) return <Navigate to={redirect ?? edition.homePath ?? '/home'} replace />;

  // 注册成功（RegisterForm 内部已 register + setSession 注册即登录）→ 与其它登录方式一致：
  // entering 遮罩后落地 redirect ?? edition.homePath ?? '/home'（合法回跳优先；无 URL 跳转到 /register，纯卡片内切 tab 完成）
  function handleRegistered(): void {
    setEntering(true);
    window.setTimeout(() => navigate(redirect ?? edition.homePath ?? '/home', { replace: true }), 600);
  }

  async function handlePasswordLogin(e: FormEvent): Promise<void> {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      setEntering(true);
      await login(account.trim(), password, tenantCode);
      if (remember) {
        localStorage.setItem(REMEMBER_KEY, JSON.stringify({ account: account.trim(), password }));
      } else {
        localStorage.removeItem(REMEMBER_KEY);
      }
      window.setTimeout(() => navigate(redirect ?? edition.homePath ?? '/home', { replace: true }), 600);
    } catch (err) {
      setEntering(false);
      setError(loginErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function sendLoginCode(): Promise<void> {
    if (!phone.trim()) return;
    setError(null);
    try {
      await sendCode('SMS', phone.trim(), 'LOGIN');
      setCountdown(60);
    } catch (err) {
      setError(loginErrorMessage(err));
    }
  }

  async function handleSmsLogin(): Promise<void> {
    setError(null);
    setSubmitting(true);
    try {
      setEntering(true);
      const token = await loginWithCode(tenantCode, 'SMS', phone.trim(), code.trim());
      if (token.activationRequired) {
        // 首次登录(管理员建用户未设密码) → 引导激活设置密码
        setSession(token);
        window.setTimeout(() => navigate('/activate', { replace: true }), 300);
        return;
      }
      setSession(token);
      window.setTimeout(() => navigate(redirect ?? edition.homePath ?? '/home', { replace: true }), 600);
    } catch (err) {
      setEntering(false);
      setError(loginErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function sendForgotCode(): Promise<void> {
    if (!forgotPhone.trim()) return;
    setForgotError(null);
    try {
      await sendCode('SMS', forgotPhone.trim(), 'RESET_PASSWORD');
      setForgotCountdown(60);
    } catch (err) {
      setForgotError(loginErrorMessage(err));
    }
  }

  async function handleResetPassword(): Promise<void> {
    setForgotError(null);
    setSubmitting(true);
    try {
      await resetPassword(edition.tenantCode, 'SMS', forgotPhone.trim(), forgotCode.trim(), forgotPassword);
      setForgotOpen(false);
      setForgotPhone('');
      setForgotCode('');
      setForgotPassword('');
      setMode('password');
    } catch (err) {
      setForgotError(loginErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  const modeTabs = (
    <Segmented
      block
      value={mode}
      onChange={(v) => {
        setMode(v as 'password' | 'sms' | 'register');
        setError(null);
      }}
      options={
        registerEnabled
          ? [
              { label: t('login.tab_password'), value: 'password' },
              { label: t('login.tab_code'), value: 'sms' },
              { label: t('login.tab_register'), value: 'register' },
            ]
          : [
              { label: t('login.tab_password'), value: 'password' },
              { label: t('login.tab_code'), value: 'sms' },
            ]
      }
      style={{ marginBottom: 16 }}
    />
  );

  // 租户输入框仅登录模式展示；注册表单自带固定租户占位（RegisterForm 内 tenantCode）
  const tenantField = !hideTenantInput && (
    <label className="field">
      <span className="field-label">{t('login.tenant')}</span>
      <input
        className="field-input"
        value={tenantCode}
        onChange={(e) => setTenantCode(e.target.value)}
        placeholder={t('login.tenant_placeholder')}
        autoComplete="organization"
      />
    </label>
  );

  return (
    <div className="login-page">
      <button className="portal-link-top" type="button" onClick={() => navigate('/portal')}>
        {t('login.portal_entry')}
      </button>
      <div className="login-brand">
        <h1 className="login-title">{edition.brandName}</h1>
        {edition.slogan && <p className="login-slogan">{edition.slogan}</p>}
      </div>

      {registerEnabled && mode === 'register' ? (
        // 注册 tab：同卡片内嵌客户包 RegisterForm（懒加载，加载中 Spin；无 URL 跳转）
        <div className="login-card">
          {modeTabs}
          {RegisterFormCtor ? (
            <RegisterFormCtor onRegistered={handleRegistered} />
          ) : (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '32px 0' }}>
              <Spin />
            </div>
          )}
        </div>
      ) : (
        // 登录/短信模式：外层 <form> 承载密码登录隐式提交；RegisterForm 自带 <form> 不可嵌套，故注册走独立分支
        <form className="login-card" onSubmit={handlePasswordLogin}>
          {modeTabs}
          {tenantField}

        {mode === 'password' ? (
          <>
            <label className="field">
              <span className="field-label">{t('login.username_label')}</span>
              <input
                className="field-input"
                value={account}
                onChange={(e) => setAccount(e.target.value)}
                placeholder={t('login.username_placeholder')}
                autoComplete="username"
                required
              />
            </label>
            <label className="field">
              <span className="field-label">{t('login.password')}</span>
              <input
                className="field-input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('login.password_placeholder')}
                autoComplete="current-password"
                required
              />
            </label>
            <div className="login-options">
              <label className="login-remember">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                {t('login.remember')}
              </label>
              <button
                type="button"
                className="login-forgot-link"
                onClick={() => {
                  setForgotOpen(true);
                  setForgotError(null);
                }}
              >
                {t('login.forgot')}
              </button>
            </div>
          </>
        ) : (
          <>
            <label className="field">
              <span className="field-label">{t('login.phone')}</span>
              <input
                className="field-input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t('login.phone_placeholder')}
                autoComplete="tel"
                required
              />
            </label>
            <label className="field">
              <span className="field-label">{t('login.code')}</span>
              <div className="login-code-row">
                <input
                  className="field-input"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder={t('login.code_placeholder')}
                  autoComplete="one-time-code"
                  required
                />
                <Button
                  type="primary"
                  ghost
                  disabled={countdown > 0 || !phone.trim()}
                  onClick={() => void sendLoginCode()}
                >
                  {countdown > 0 ? `${countdown}s` : t('login.send_code')}
                </Button>
              </div>
            </label>
          </>
        )}

        {error && <p className="login-error">{error}</p>}

        <Button
          type="primary"
          block
          htmlType={mode === 'password' ? 'submit' : 'button'}
          loading={submitting}
          style={{ height: 44, fontSize: 16 }}
          onClick={mode === 'sms' ? () => void handleSmsLogin() : undefined}
        >
          {mode === 'password' ? t('login.submit') : t('login.tab_code')}
        </Button>
        </form>
      )}

      {entering && (
        <div className="login-entering">
          <Spin size="large" />
          <p>{t('login.entering')}</p>
        </div>
      )}

      {/* 忘记密码 */}
      <Modal
        title={t('forgot.title')}
        open={forgotOpen}
        onCancel={() => setForgotOpen(false)}
        onOk={() => void handleResetPassword()}
        okText={t('forgot.reset')}
        okButtonProps={{ loading: submitting, disabled: !forgotPassword }}
        destroyOnClose
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 8 }}>
          <Input
            placeholder={t('forgot.phone')}
            value={forgotPhone}
            onChange={(e) => setForgotPhone(e.target.value)}
          />
          <div style={{ display: 'flex', gap: 8 }}>
            <Input
              placeholder={t('login.code_placeholder')}
              value={forgotCode}
              onChange={(e) => setForgotCode(e.target.value)}
            />
            <Button
              disabled={forgotCountdown > 0 || !forgotPhone.trim()}
              onClick={() => void sendForgotCode()}
            >
              {forgotCountdown > 0 ? `${forgotCountdown}s` : t('login.send_code')}
            </Button>
          </div>
          <Input.Password
            placeholder={t('forgot.new_password_placeholder')}
            value={forgotPassword}
            onChange={(e) => setForgotPassword(e.target.value)}
          />
          {forgotError && <p className="login-error" style={{ margin: 0 }}>{forgotError}</p>}
        </div>
      </Modal>
    </div>
  );
}
