import { useState } from 'react'
import { ArrowRight, Bell, Check, HeartPulse, ShieldAlert, SlidersHorizontal } from 'lucide-react'
import { Button, Field, Input, SurfaceCard } from './ui/primitives'
import { BrandLogoIcon, BrandMark } from './ui/BrandMark'
import { FloatingBubbles } from './ui/FloatingBubbles'
import type { FontChoice, Language, TextSizeChoice, ThemeMode } from '../types/health'
import { confirmSignUp, resendConfirmationCode, signUp } from '../services/auth'

interface LoginViewProps {
  t: Record<string, string>
  language: Language
  theme: ThemeMode
  font: FontChoice
  textSize: TextSizeChoice
  awsMode?: boolean
  onOpenSettings: () => void
  onLanguageChange: (lang: Language) => void
  onLogin: (email: string, password: string) => void | Promise<void>
}

export function LoginView({
  t,
  language,
  awsMode = false,
  onOpenSettings,
  onLanguageChange,
  onLogin,
}: LoginViewProps) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'confirm'>('signin')
  const [email, setEmail] = useState(awsMode ? '' : 'ananya.sharma@ash.demo')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const switchMode = (next: 'signin' | 'signup' | 'confirm') => {
    setMode(next)
    setError(null)
    setNotice(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)

    if (mode !== 'confirm' && !email.trim()) {
      setError(language === 'hi' ? 'कृपया ईमेल दर्ज करें।' : 'Enter your email address.')
      return
    }
    if ((mode === 'signin' && awsMode) || mode === 'signup') {
      if (!password) {
        setError(language === 'hi' ? 'कृपया पासवर्ड दर्ज करें।' : 'Enter your password.')
        return
      }
    }
    if (mode === 'confirm' && !code.trim()) {
      setError(
        language === 'hi'
          ? 'कृपया ईमेल में मिला सत्यापन कोड दर्ज करें।'
          : 'Enter the verification code from your email.'
      )
      return
    }

    setSubmitting(true)
    try {
      if (mode === 'signup') {
        const result = await signUp(email.trim(), password)
        if (result.needsConfirmation) {
          setMode('confirm')
          setCode('')
          setNotice(
            `We sent a verification code to ${result.destination || email.trim()}. Check your inbox (and spam).`
          )
          return
        }
        await onLogin(email.trim(), password)
        return
      }

      if (mode === 'confirm') {
        await confirmSignUp(email.trim(), code.trim())
        await onLogin(email.trim(), password)
        return
      }

      await onLogin(email.trim() || 'ananya.sharma@ash.demo', password)
    } catch (err) {
      if (
        mode === 'signin' &&
        awsMode &&
        err instanceof Error &&
        /not confirmed|UserNotConfirmed/i.test(err.message)
      ) {
        setMode('confirm')
        setCode('')
        setNotice(`Your account needs verification. Enter the code sent to ${email.trim()}.`)
        return
      }
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleResend = async () => {
    setError(null)
    setNotice(null)
    setSubmitting(true)
    try {
      const destination = await resendConfirmationCode(email.trim())
      setNotice(`A new verification code was sent to ${destination || email.trim()}.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend the code. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-[var(--color-background)] text-[var(--color-text)]">
      <FloatingBubbles />
      {/* Top Bar — borderless translucent float */}
      <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between gap-3 bg-[var(--color-background)]/75 backdrop-blur-lg px-5 lg:px-12">
        <BrandMark language={language} compact />

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onLanguageChange(language === 'en' ? 'hi' : 'en')}
          >
            {language === 'en' ? 'हिंदी' : 'English'}
          </Button>
          <Button variant="secondary" size="sm" onClick={onOpenSettings} aria-label={t.displaySettings}>
            <SlidersHorizontal className="h-4 w-4" strokeWidth={1.75} />
            <span className="hidden sm:inline">{t.displaySettings}</span>
          </Button>
        </div>
      </header>

      {/* Main Split Layout */}
      <main className="relative z-10 mx-auto grid w-full max-w-[1160px] flex-1 items-center gap-12 px-6 py-12 lg:grid-cols-[1.15fr_0.85fr] lg:px-12 lg:py-20">
        <section className="panel-enter max-w-[580px]">
          <div className="mb-6 flex items-center gap-4">
            <BrandLogoIcon size={82} />
            <div>
              <div className="font-brand text-[20px] leading-tight text-[var(--color-text)] uppercase sm:text-[24px]">
                {language === 'hi' ? 'अश्विनी कुमार' : 'Ashwini Kumar'}
              </div>
              <div className="font-brand-sub mt-1 text-[11px] text-[var(--color-muted-text)] uppercase">
                {language === 'hi' ? 'शिविर · ASH' : 'Shivir · ASH'}
              </div>
            </div>
          </div>

          <h1 className="font-editorial text-[36px] leading-[40px] text-[var(--color-text)] sm:text-[46px] sm:leading-[50.6px]">
            {t.loginTitle}
          </h1>
          <p className="mt-5 max-w-[52ch] text-[15px] leading-[24px] text-[var(--color-muted-text)]">
            {t.loginSubtitle}
          </p>

          <div className="mt-10 grid gap-4 border-t border-[var(--color-border)] pt-8 sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-olive-muted)]" strokeWidth={2} />
              <div>
                <p className="text-[14px] font-medium text-[var(--color-text)]">
                  {language === 'hi' ? 'परिवार, वरिष्ठ और पालतू' : 'Parents, family & pets'}
                </p>
                <p className="mt-0.5 text-[13px] text-[var(--color-muted-text)]">
                  {language === 'hi'
                    ? 'प्रत्येक सदस्य की दवाइयाँ, लैब रिपोर्ट और डॉक्टर।'
                    : 'Dedicated records, medicines, and doctors per member.'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-olive-muted)]" strokeWidth={1.75} />
              <div>
                <p className="text-[14px] font-medium text-[var(--color-text)]">
                  {language === 'hi' ? 'एलेक्सा व SMS रिमाइंडर' : 'Alexa & SMS alerts'}
                </p>
                <p className="mt-0.5 text-[13px] text-[var(--color-muted-text)]">
                  {language === 'hi'
                    ? 'खुराक, रिफिल और अपॉइंटमेंट की समय पर सूचना।'
                    : 'Dose, refill, and visit alerts ready for AWS SNS.'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-urgent)]" strokeWidth={1.75} />
              <div>
                <p className="text-[14px] font-medium text-[var(--color-text)]">
                  {language === 'hi' ? 'आपातकाल और वरिष्ठ मोड' : 'Senior & Emergency mode'}
                </p>
                <p className="mt-0.5 text-[13px] text-[var(--color-muted-text)]">
                  {language === 'hi'
                    ? 'बड़े फ़ॉन्ट, हाई कंट्रास्ट और वन-टैप SOS कार्ड।'
                    : 'Priority checks, large type, and instant SOS card.'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <HeartPulse className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-olive-muted)]" strokeWidth={1.75} />
              <div>
                <p className="text-[14px] font-medium text-[var(--color-text)]">
                  {language === 'hi' ? 'वॉइस इनपुट (हिंदी व अंग्रेज़ी)' : 'Voice input (HI / EN)'}
                </p>
                <p className="mt-0.5 text-[13px] text-[var(--color-muted-text)]">
                  {language === 'hi'
                    ? 'बोलकर या टाइप करके तुरंत स्वास्थ्य नोट जोड़ें।'
                    : 'Capture notes by voice or text in both languages.'}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="panel-enter">
          <SurfaceCard className="p-6 sm:p-8">
            <h2 className="font-editorial text-[30px] leading-[36px] text-[var(--color-text)]">
              {mode === 'signin'
                ? awsMode
                  ? language === 'hi'
                    ? 'साइन इन करें'
                    : 'Sign in'
                  : t.signIn
                : mode === 'signup'
                  ? language === 'hi'
                    ? 'खाता बनाएँ'
                    : 'Create account'
                  : language === 'hi'
                    ? 'ईमेल सत्यापित करें'
                    : 'Verify your email'}
            </h2>
            <p className="mt-2 text-[14px] leading-[20px] text-[var(--color-muted-text)]">
              {mode === 'signin'
                ? awsMode
                  ? language === 'hi'
                    ? 'अपने परिवार के स्वास्थ्य डैशबोर्ड तक पहुँचने के लिए साइन इन करें।'
                    : 'Sign in with your email and password to access your private family workspace.'
                  : t.demoHint
                : mode === 'signup'
                  ? language === 'hi'
                    ? 'नया परिवार खाता बनाने के लिए अपने ईमेल से पंजीकरण करें।'
                    : 'Register with your email to create your private family health workspace.'
                  : `Enter the code sent to ${email || 'your email'} to activate your account.`}
            </p>

            <form onSubmit={handleSubmit} className="mt-6 grid gap-4">
              <Field label={t.emailLabel}>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  autoComplete="email"
                  readOnly={mode === 'confirm'}
                  className="bg-[var(--color-background)]"
                />
              </Field>

              {mode !== 'confirm' ? (
                <Field label={t.passwordLabel}>
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    className="bg-[var(--color-background)]"
                  />
                </Field>
              ) : (
                <Field label={language === 'hi' ? 'सत्यापन कोड' : 'Verification code'}>
                  <Input
                    type="text"
                    inputMode="numeric"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="123456"
                    autoComplete="one-time-code"
                    className="bg-[var(--color-background)]"
                  />
                </Field>
              )}

              {mode === 'signup' && (
                <p className="text-[12px] leading-[18px] text-[var(--color-text-secondary)]">
                  Use at least 8 characters with uppercase, lowercase, and a number.
                </p>
              )}

              <Button
                type="submit"
                size="lg"
                disabled={submitting}
                className="mt-2 w-full justify-between px-5"
              >
                <span>
                  {submitting
                    ? language === 'hi'
                      ? 'कृपया प्रतीक्षा करें…'
                      : 'Please wait…'
                    : mode === 'signin'
                      ? awsMode
                        ? language === 'hi'
                          ? 'साइन इन करें'
                          : 'Sign in'
                        : t.enterDemo
                      : mode === 'signup'
                        ? language === 'hi'
                          ? 'खाता बनाएँ'
                          : 'Create account'
                        : language === 'hi'
                          ? 'सत्यापित करें और साइन इन करें'
                          : 'Verify & sign in'}
                </span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </Button>
            </form>

            {error && (
              <p
                role="alert"
                className="mt-3 break-words text-[13px] leading-[18px] text-[var(--color-urgent)]"
              >
                {error}
              </p>
            )}

            {notice && (
              <p
                role="status"
                className="mt-3 break-words text-[13px] leading-[18px] text-[var(--color-olive-muted)]"
              >
                {notice}
              </p>
            )}

            {awsMode && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {mode === 'signin' && (
                  <Button variant="secondary" size="sm" onClick={() => switchMode('signup')}>
                    {language === 'hi' ? 'नया खाता बनाएँ' : 'Create an account'}
                  </Button>
                )}
                {mode === 'signup' && (
                  <Button variant="secondary" size="sm" onClick={() => switchMode('signin')}>
                    {language === 'hi'
                      ? 'पहले से खाता है? साइन इन करें'
                      : 'Already have an account? Sign in'}
                  </Button>
                )}
                {mode === 'confirm' && (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={submitting}
                      onClick={handleResend}
                    >
                      {language === 'hi' ? 'कोड फिर भेजें' : 'Resend code'}
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => switchMode('signin')}>
                      {language === 'hi' ? 'साइन इन पर लौटें' : 'Back to sign in'}
                    </Button>
                  </>
                )}
              </div>
            )}

            <div className="mt-6 border-t border-[var(--color-border)] pt-4 text-[12px] text-[var(--color-text-secondary)]">
              {awsMode
                ? language === 'hi'
                  ? 'Amazon Cognito द्वारा सुरक्षित। नए उपयोगकर्ता ईमेल सत्यापन के साथ पंजीकरण कर सकते हैं।'
                  : 'Secured by Amazon Cognito. New users can register and verify by email.'
                : t.demoNotice}
            </div>
          </SurfaceCard>
        </section>
      </main>
    </div>
  )
}
