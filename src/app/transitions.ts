import type { createBrowserRouter } from 'react-router-dom'

type Router = ReturnType<typeof createBrowserRouter>

/**
 * Page changes move the whole screen (header, page and bottom bar together) with the browser's
 * View Transitions. Browsers without them keep the page-only animation in RouteStates.
 */
export const screenTransitions = typeof document !== 'undefined' && 'startViewTransition' in document

let moved = false
/** True once the user has changed page; sections only rise one by one on the first screen. */
export const hasMoved = () => moved

/** Gives every change of page a screen transition, without marking each link and button. */
export function enableScreenTransitions(router: Router) {
  if (!screenTransitions) return
  const navigate = router.navigate.bind(router) as (to: unknown, options?: { viewTransition?: boolean }) => Promise<void>
  router.navigate = ((to: Parameters<Router['navigate']>[0], options?: { viewTransition?: boolean }) => {
    if (typeof to === 'number') return navigate(to)
    // tabs, filters and searches only change the query: the screen stays still for those
    const path = typeof to === 'string' ? to.split(/[?#]/)[0] : to?.pathname
    if (!path || path === window.location.pathname) return navigate(to, options)
    moved = true
    return navigate(to, { ...options, viewTransition: options?.viewTransition ?? true })
  }) as Router['navigate']
  window.addEventListener('popstate', () => {
    moved = true
  })
}
