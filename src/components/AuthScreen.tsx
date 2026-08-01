import { useState } from 'react'
import type { FormEvent } from 'react'
import { loginUser, registerUser, resetPassword } from '../lib/auth'

type Mode = 'login' | 'register'

function authErrorMessage(err: unknown): string {
  const code = err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : ''
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-posta veya şifre hatalı.'
    case 'auth/email-already-in-use':
      return 'Bu e-posta adresi zaten kayıtlı.'
    case 'auth/weak-password':
      return 'Şifre en az 6 karakter olmalı.'
    case 'auth/invalid-email':
      return 'Geçerli bir e-posta adresi girin.'
    case 'auth/too-many-requests':
      return 'Çok fazla deneme yapıldı, lütfen biraz sonra tekrar deneyin.'
    default:
      return 'Bir hata oluştu, lütfen tekrar deneyin.'
  }
}

const emptyForm = { name: '', phone: '', address: '', email: '', password: '', confirmPassword: '' }

function EyeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function EyeOffIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a19.7 19.7 0 0 1 5.06-5.94M9.9 4.24A10.4 10.4 0 0 1 12 4c7 0 11 8 11 8a19.8 19.8 0 0 1-2.16 3.19" />
      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  )
}

interface PasswordInputProps {
  value: string
  onChange: (value: string) => void
  placeholder: string
  autoComplete: string
}

function PasswordInput({ value, onChange, placeholder, autoComplete }: PasswordInputProps) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="auth-password-field">
      <input
        aria-label={placeholder}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required
      />
      <button
        type="button"
        className="auth-toggle-password"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Şifreyi gizle' : 'Şifreyi göster'}
      >
        {visible ? <EyeOffIcon /> : <EyeIcon />}
      </button>
    </div>
  )
}

function AuthScreen() {
  const [mode, setMode] = useState<Mode>('login')
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [loading, setLoading] = useState(false)

  const switchMode = (next: Mode) => {
    setMode(next)
    setError('')
    setInfo('')
    setForm(emptyForm)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setInfo('')

    const email = form.email.trim()
    if (!email || form.password.length < 6) {
      setError('Geçerli bir e-posta girin ve şifre en az 6 karakter olsun.')
      return
    }
    if (mode === 'register' && !form.name.trim()) {
      setError('İsim soyisim gerekli.')
      return
    }
    if (mode === 'register' && form.password !== form.confirmPassword) {
      setError('Şifreler eşleşmiyor.')
      return
    }

    setLoading(true)
    try {
      if (mode === 'register') {
        await registerUser({
          name: form.name,
          phone: form.phone,
          address: form.address,
          email,
          password: form.password,
        })
      } else {
        await loginUser(email, form.password)
      }
    } catch (err) {
      setError(authErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const handleForgotPassword = async () => {
    setError('')
    setInfo('')
    const email = form.email.trim()
    if (!email) {
      setError('Şifre sıfırlamak için önce e-posta girin.')
      return
    }
    try {
      await resetPassword(email)
      setInfo('Şifre sıfırlama bağlantısı e-postanıza gönderildi.')
    } catch (err) {
      setError(authErrorMessage(err))
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h1>{mode === 'login' ? 'Giriş Yap' : 'Kayıt Ol'}</h1>

        {error && <div className="auth-error">{error}</div>}
        {info && <div className="auth-info">{info}</div>}

        {mode === 'register' && (
          <>
            <input
              aria-label="İsim Soyisim"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="İsim Soyisim"
              autoComplete="name"
              required
            />
            <input
              aria-label="Telefon"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="Telefon"
              autoComplete="tel"
            />
            <input
              aria-label="Adres"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Adres"
              autoComplete="street-address"
            />
          </>
        )}

        <input
          aria-label="E-posta"
          type="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          placeholder="E-posta"
          autoComplete="email"
          required
        />
        <PasswordInput
          value={form.password}
          onChange={(value) => setForm({ ...form, password: value })}
          placeholder="Şifre"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
        />

        {mode === 'register' && (
          <PasswordInput
            value={form.confirmPassword}
            onChange={(value) => setForm({ ...form, confirmPassword: value })}
            placeholder="Şifre (Tekrar)"
            autoComplete="new-password"
          />
        )}

        {mode === 'login' && (
          <button type="button" className="auth-forgot" onClick={handleForgotPassword}>
            Şifreni mi unuttun?
          </button>
        )}

        <button type="submit" className="auth-submit" disabled={loading}>
          {loading ? 'Lütfen bekleyin...' : mode === 'login' ? 'Giriş Yap' : 'Kayıt Ol'}
        </button>

        <p className="auth-switch">
          {mode === 'login' ? (
            <>
              Hesabın yok mu?{' '}
              <button type="button" onClick={() => switchMode('register')}>
                Kayıt Ol
              </button>
            </>
          ) : (
            <>
              Zaten hesabın var mı?{' '}
              <button type="button" onClick={() => switchMode('login')}>
                Giriş Yap
              </button>
            </>
          )}
        </p>
      </form>
    </div>
  )
}

export default AuthScreen
