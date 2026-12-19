import { useState } from 'react'
import { ArrowRight, Bell, Check, HeartPulse, ShieldAlert, SlidersHorizontal } from 'lucide-react'
import { Button, Field, Input, SurfaceCard } from './ui/primitives'
import { BrandLogoIcon, BrandMark } from './ui/BrandMark'
import { FloatingBubbles } from './ui/FloatingBubbles'
import type { FontChoice, Language, TextSizeChoice, ThemeMode } from '../types/health'

interface LoginViewProps {
  t: Record<string, string>
  language: Language
  theme: ThemeMode
  font: FontChoice
  textSize: TextSizeChoice
  onOpenSettings: () => void
  onLanguageChange: (lang: Language) => void
  onLogin: (email: string) => void
}

export function LoginView({
  t,
  language,
  onOpenSettings,
  onLanguageChange,
  onLogin,
}: LoginViewProps) {
  const [email, setEmail] = useState('ananya.sharma@ash.demo')
  const [password, setPassword] = useState('••••••••••••')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onLogin(email.trim() || 'ananya.sharma@ash.demo')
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
          <Button variant="secondary" size="sm" onClick={onOpenSettings}>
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
              {t.signIn}
            </h2>
            <p className="mt-2 text-[14px] leading-[20px] text-[var(--color-muted-text)]">
              {t.demoHint}
            </p>

            <form onSubmit={handleSubmit} className="mt-6 grid gap-4">
              <Field label={t.emailLabel}>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="bg-[var(--color-background)]"
                />
              </Field>
              <Field label={t.passwordLabel}>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="bg-[var(--color-background)]"
                />
              </Field>

              <Button type="submit" size="lg" className="mt-2 w-full justify-between px-5">
                <span>{t.enterDemo}</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </Button>
            </form>

            <div className="mt-6 border-t border-[var(--color-border)] pt-4 text-[12px] text-[var(--color-text-secondary)]">
              {t.demoNotice}
            </div>
          </SurfaceCard>
        </section>
      </main>
    </div>
  )
}
