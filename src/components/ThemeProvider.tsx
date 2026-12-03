import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { DEFAULT_THEME_MODE, THEME_STORAGE_KEY, parseThemeMode, type ThemeMode } from '@/lib/theme-pref'

/** 用户在 UI 上选择的主题模式（类型与默认值在 lib/theme-pref，preload 共用） */
export type { ThemeMode }
/** 实际生效的主题（system 模式会再解析为 light 或 dark） */
export type ResolvedTheme = 'light' | 'dark'

interface ThemeContextValue {
  theme: ThemeMode
  setTheme: (t: ThemeMode) => void
  resolved: ResolvedTheme
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

/** lazy 读取 localStorage，避免 SSR / 同步首屏读不到 storage 时给出错误初始值。
 *  无存储记录时默认深色（桌面壳的设计基准），而非跟随系统。 */
function readStoredTheme(): ThemeMode {
  if (typeof window === 'undefined') return DEFAULT_THEME_MODE
  try {
    return parseThemeMode(window.localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    // localStorage 可能被禁用（隐私模式 / 配额异常），退回默认
    return DEFAULT_THEME_MODE
  }
}

function getSystemPref(): ResolvedTheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light'
  // Multi-signal fusion: prefer the standard `prefers-color-scheme`, but also
  // honour legacy `prefers-color` and Firefox's `-moz-prefers-color` so a
  // browser that reports only the older API still drives the theme correctly.
  const signals = [
    window.matchMedia('(prefers-color-scheme: dark)').matches,
    window.matchMedia('(prefers-color: dark)').matches,
    window.matchMedia('(-moz-prefers-color: dark)').matches,
  ]
  return signals.some(Boolean) ? 'dark' : 'light'
}

function applyResolvedToDom(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (resolved === 'dark') root.classList.add('dark')
  else root.classList.remove('dark')
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(() => readStoredTheme())
  const [systemResolved, setSystemResolved] = useState<ResolvedTheme>(() => getSystemPref())

  // 仅在 system 模式下关注系统偏好的变化
  useEffect(() => {
    if (theme !== 'system') return
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mql = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e: MediaQueryListEvent) => {
      setSystemResolved(e.matches ? 'dark' : 'light')
    }
    // 兼容新旧 API：现代浏览器 addEventListener，旧 Safari 用 addListener
    if (mql.addEventListener) mql.addEventListener('change', onChange)
    else mql.addListener(onChange)
    // effect 跑的时候再校准一次，防止 init 与监听挂载之间偏好已变
    setSystemResolved(mql.matches ? 'dark' : 'light')
    return () => {
      if (mql.removeEventListener) mql.removeEventListener('change', onChange)
      else mql.removeListener(onChange)
    }
  }, [theme])

  const resolved: ResolvedTheme = theme === 'system' ? systemResolved : theme

  // 把 resolved 同步到 <html class="dark">
  useEffect(() => {
    applyResolvedToDom(resolved)
  }, [resolved])

  // 托盘菜单的原生深浅色跟随应用主题（仅桌面壳有此通道）。'system' 原样
  // 透传：themeSource='system' 不覆盖媒体查询，渲染层的 system 检测读到的
  // 仍是真实系统偏好；切回 system 模式时上面的 effect 会重新校准。
  useEffect(() => {
    void window.desktopBridge?.syncTrayPrefs({ theme })
  }, [theme])

  // Favicon: always follow the OS/browser `prefers-color-scheme` so the icon
  // stays visible regardless of the app's manual theme override.
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const updateFavicon = (dark: boolean) => {
      const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
      if (!link) return
      const stroke = dark ? '%23ffffff' : '%23000000'
      link.href = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='${stroke}' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 3v18h18'/%3E%3Cpath d='M7 16V9'/%3E%3Cpath d='M12 16v-4'/%3E%3Cpath d='M17 16V6'/%3E%3C/svg%3E`
    }
    const mql = window.matchMedia('(prefers-color-scheme: dark)')
    updateFavicon(mql.matches)
    const onChange = (e: MediaQueryListEvent) => updateFavicon(e.matches)
    if (mql.addEventListener) mql.addEventListener('change', onChange)
    else mql.addListener(onChange)
    return () => {
      if (mql.removeEventListener) mql.removeEventListener('change', onChange)
      else mql.removeListener(onChange)
    }
  }, [])

  const setTheme = useCallback((t: ThemeMode) => {
    // Flip <html class="dark"> synchronously, on top of the effect below: a view
    // transition snapshots the incoming frame the moment its callback returns,
    // so a class applied later (after the next commit) would land outside the
    // animation and the reveal would show the old theme on both sides. Applying
    // it here is idempotent with the effect.
    applyResolvedToDom(t === 'system' ? getSystemPref() : t)
    setThemeState(t)
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, t)
    } catch {
      // 配额满 / 隐私模式写不进去，状态仍然在内存里
    }
  }, [])

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, setTheme, resolved }),
    [theme, setTheme, resolved],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within <ThemeProvider>')
  return ctx
}