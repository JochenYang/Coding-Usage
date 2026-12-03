import { createContext, useContext, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

/**
 * True while the overlay that provides it is playing its exit animation.
 *
 * `AnimatePresence` keeps the element it rendered last and plays its `exit`
 * animation, so the leaving copy carries the props it was frozen with: an
 * `inert={!open}` on the overlay itself never reaches it, and `exit` cannot
 * carry `pointer-events` either (motion does not apply it). Props are frozen,
 * context is not — a provider *outside* the presence child still reaches the
 * content inside it, which is what makes this work.
 */
const ExitingContext = createContext(false)

export function ExitingProvider({
  exiting,
  children,
}: {
  exiting: boolean
  children: ReactNode
}) {
  return <ExitingContext.Provider value={exiting}>{children}</ExitingContext.Provider>
}

/**
 * The content of an overlay: out of hit-testing and the tab order for as long
 * as the overlay is on its way out, so a second press on a button of a dialog
 * that is already closing cannot land.
 */
export function ExitingInert({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const exiting = useContext(ExitingContext)
  return (
    <div inert={exiting} className={cn(className, exiting && 'pointer-events-none')}>
      {children}
    </div>
  )
}
