import { Modal, Button } from './ui/primitives'
import type { FontChoice, Language, TextSizeChoice, ThemeMode } from '../types/health'
import { cn } from '../lib/utils'

interface AccessibilityModalProps {
  open: boolean
  onClose: () => void
  t: Record<string, string>
  language: Language
  theme: ThemeMode
  font: FontChoice
  textSize: TextSizeChoice
  onLanguageChange: (v: Language) => void
  onThemeChange: (v: ThemeMode) => void
  onFontChange: (v: FontChoice) => void
  onTextSizeChange: (v: TextSizeChoice) => void
}

export function AccessibilityModal({
  open,
  onClose,
  t,
  language,
  theme,
  font,
  textSize,
  onLanguageChange,
  onThemeChange,
  onFontChange,
  onTextSizeChange,
}: AccessibilityModalProps) {
  const optionClass = (active: boolean) =>
    cn(
      'g2-control flex flex-col items-start px-3.5 py-2.5 text-left transition-all duration-200 cursor-pointer',
      active
        ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)] shadow-[var(--shadow-control)]'
        : 'bg-[var(--color-control-bg)] text-[var(--color-text)] hover:bg-[var(--color-control-hover)]'
    )

  const subTextClass = (active: boolean) =>
    cn('text-[12px]', active ? 'opacity-90' : 'text-[var(--color-muted-text)]')

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t.displaySettings}
      subtitle={
        language === 'hi'
          ? 'हिंदी/अंग्रेज़ी भाषा, डार्क मोड, हाई कंट्रास्ट और फ़ॉन्ट बदलें।'
          : 'Adjust language, theme contrast, font pairing, and reading scale.'
      }
    >
      <div className="grid gap-6">
        {/* Language */}
        <section>
          <p className="mb-2 text-[12px] font-medium text-[var(--color-muted-text)]">
            {t.languageLabel}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className={optionClass(language === 'en')}
              onClick={() => onLanguageChange('en')}
            >
              <span className="text-[14px] font-medium">English</span>
              <span className={subTextClass(language === 'en')}>EN · India</span>
            </button>
            <button
              type="button"
              className={optionClass(language === 'hi')}
              onClick={() => onLanguageChange('hi')}
            >
              <span className="text-[14px] font-medium">हिंदी (Hindi)</span>
              <span className={subTextClass(language === 'hi')}>HI · देवनागरी</span>
            </button>
          </div>
        </section>

        {/* Appearance / Theme */}
        <section>
          <p className="mb-2 text-[12px] font-medium text-[var(--color-muted-text)]">
            {t.themeLabel}
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              className={optionClass(theme === 'light')}
              onClick={() => onThemeChange('light')}
            >
              <span className="text-[14px] font-medium">{t.themeLight}</span>
              <span className={subTextClass(theme === 'light')}>#F6F5F2</span>
            </button>
            <button
              type="button"
              className={optionClass(theme === 'dark')}
              onClick={() => onThemeChange('dark')}
            >
              <span className="text-[14px] font-medium">{t.themeDark}</span>
              <span className={subTextClass(theme === 'dark')}>#161614</span>
            </button>
            <button
              type="button"
              className={optionClass(theme === 'contrast')}
              onClick={() => onThemeChange('contrast')}
            >
              <span className="text-[14px] font-medium">{t.themeContrast}</span>
              <span className={subTextClass(theme === 'contrast')}>AAA 21:1</span>
            </button>
          </div>
        </section>

        {/* Font choice */}
        <section>
          <p className="mb-2 text-[12px] font-medium text-[var(--color-muted-text)]">
            {t.fontLabel}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: 'editorial', label: t.fontEditorial, sample: 'Newsreader + DM Sans' },
                { id: 'sans', label: t.fontSans, sample: 'Plus Jakarta Sans' },
                { id: 'accessible', label: t.fontAccessible, sample: 'Atkinson Hyperlegible' },
                { id: 'serif', label: t.fontSerif, sample: 'Lora Serif' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                className={optionClass(font === item.id)}
                onClick={() => onFontChange(item.id)}
              >
                <span className="text-[14px] font-medium">{item.label}</span>
                <span className={subTextClass(font === item.id)}>{item.sample}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Text size */}
        <section>
          <p className="mb-2 text-[12px] font-medium text-[var(--color-muted-text)]">
            {t.textSizeLabel}
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              className={optionClass(textSize === 'md')}
              onClick={() => onTextSizeChange('md')}
            >
              <span className="text-[14px] font-medium">{t.sizeStandard}</span>
              <span className={subTextClass(textSize === 'md')}>14px</span>
            </button>
            <button
              type="button"
              className={optionClass(textSize === 'lg')}
              onClick={() => onTextSizeChange('lg')}
            >
              <span className="text-[14px] font-medium">{t.sizeLarge}</span>
              <span className={subTextClass(textSize === 'lg')}>16px</span>
            </button>
            <button
              type="button"
              className={optionClass(textSize === 'xl')}
              onClick={() => onTextSizeChange('xl')}
            >
              <span className="text-[14px] font-medium">{t.sizeXL}</span>
              <span className={subTextClass(textSize === 'xl')}>18px</span>
            </button>
          </div>
        </section>

        <div className="flex justify-end border-t border-[var(--color-border)] pt-4">
          <Button variant="primary" onClick={onClose}>
            {t.close}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
