import {isAbsent, isDefined, Procedure} from "@opendaw/lib-std"

export namespace DevView {
    const tracking = new WeakMap<Window, Set<number>>()
    export const install = (owner: Window): void => {
        if (tracking.has(owner) || typeof owner.addEventListener !== "function") {return}
        const active = new Set<number>()
        tracking.set(owner, active)
        owner.addEventListener("pointerdown", event => active.add(event.pointerId), true)
        owner.addEventListener("pointerup", event => active.delete(event.pointerId), true)
        owner.addEventListener("pointercancel", event => active.delete(event.pointerId), true)
        owner.addEventListener("compositionstart", () => active.add(-1), true)
        owner.addEventListener("compositionend", () => active.delete(-1), true)
        owner.addEventListener("blur", () => active.clear())
    }

    export const idle = (owner = window): boolean => (tracking.get(owner)?.size ?? 0) === 0
        && isAbsent(owner.document?.querySelector("dialog[open], [aria-modal=true], [contenteditable=true]:focus, [role=menu]:focus-within"))
        && (owner.document?.getSelection()?.isCollapsed ?? true)

    export const capture = (root: Element): Procedure<Element> => {
        const indices: Array<number> = []
        const restore: Array<Procedure<Element>> = []
        const elements = [root, ...root.querySelectorAll("*")]
        elements.forEach((element, index) => {
            const {scrollTop, scrollLeft, localName, id} = element
            const focused = element.ownerDocument.activeElement === element
            const open = element.hasAttribute("open")
            if (!focused && !open && scrollTop === 0 && scrollLeft === 0) {return}
            const realm = element.ownerDocument.defaultView
            const input = isDefined(realm) && (element instanceof realm.HTMLInputElement || element instanceof realm.HTMLTextAreaElement)
                ? element : null
            const start = input?.selectionStart
            const end = input?.selectionEnd
            const value = input?.value
            restore.push(next => {
                if (isAbsent(next) || next.localName !== localName || next.id !== id
                    || next.getAttribute("name") !== element.getAttribute("name")
                    || next.getAttribute("type") !== element.getAttribute("type")) {return}
                if (open && localName === "details") {next.setAttribute("open", "")}
                const view = next.ownerDocument.defaultView
                if (focused && isDefined(view) && next instanceof view.HTMLElement) {
                    next.focus({preventScroll: true})
                    if ((next instanceof view.HTMLInputElement || next instanceof view.HTMLTextAreaElement)
                        && isDefined(start) && isDefined(end) && isDefined(value)) {
                        next.value = value
                        next.setSelectionRange(start, end)
                    }
                }
                next.scrollTop = scrollTop
                next.scrollLeft = scrollLeft
            })
            indices.push(index)
        })
        return replacement => {
            const next = [replacement, ...replacement.querySelectorAll("*")]
            restore.forEach((apply, index) => apply(next[indices[index]]))
        }
    }
}
