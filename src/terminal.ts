import { BaseTabComponent } from 'tabby-core'

/** Helpers for talking to the terminal inside a (split) tab. */

/** The terminal pane inside a top-level tab (Tabby wraps every tab in a split container). */
export function getTerminal (tab: BaseTabComponent): any | null {
    const anyTab = tab as any
    if (typeof anyTab.getAllTabs === 'function') {
        return anyTab.getAllTabs()[0] ?? null
    }
    return anyTab
}

/**
 * Resolves once the tab's terminal has an open session (for SSH: connected and logged in),
 * or null if the tab closes first or the session doesn't open within the timeout.
 *
 * Tabby starts a terminal's session only when its tab is first shown, so a restored tab
 * in the background has no session yet; the timeout counts from when the session starts
 * (frontendIsReady), not from now.
 */
export async function waitForSession (tab: BaseTabComponent, timeoutMs = 15_000): Promise<any | null> {
    let closed = false
    const sub = tab.destroyed$?.subscribe({ next: () => { closed = true }, complete: () => { closed = true } })
    try {
        let deadline: number | null = null
        while (!closed) {
            const terminal = getTerminal(tab)
            if (terminal?.session?.output$ && terminal.session.open) {
                return terminal
            }
            if (terminal?.frontendIsReady || terminal?.session) {
                deadline ??= Date.now() + timeoutMs
                if (Date.now() >= deadline) {
                    return null
                }
            }
            await sleep(100)
        }
        return null
    } finally {
        sub?.unsubscribe()
    }
}

/** Waits until the shell has printed something and then gone quiet (i.e. shows its prompt). */
export function waitForPrompt (session: any, quietMs = 600, maxMs = 6_000): Promise<void> {
    return new Promise(resolve => {
        let quietTimer: any = null
        const finish = () => {
            clearTimeout(quietTimer)
            clearTimeout(maxTimer)
            sub.unsubscribe()
            resolve()
        }
        const maxTimer = setTimeout(finish, maxMs)
        const sub = session.output$.subscribe(() => {
            clearTimeout(quietTimer)
            quietTimer = setTimeout(finish, quietMs)
        })
    })
}

function sleep (ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
}
