import katex from "katex"
import "katex/dist/katex.min.css"

const render = (tex: string, displayMode: boolean) => katex.renderToString(tex, { displayMode, throwOnError: true })

/**
 * TeX in running text. Only use from server components: the maths is then built into the page,
 * and visitors download KaTeX's styles and fonts but not its code.
 */
export function Tex({ children }: { children: string }) {
  return <span dangerouslySetInnerHTML={{ __html: render(children, false) }} />
}

/**
 * A numbered display equation. Several under one number sit side by side, or stack when the
 * page is narrow; one that is still too wide scrolls sideways on its own.
 */
export function Equation({ number, children }: { number: number; children: string | string[] }) {
  const parts = Array.isArray(children) ? children : [children]
  return (
    <div className="flex items-center gap-3">
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-center gap-x-8 text-[13px] sm:text-base [&_.katex-display]:m-0!">
        {parts.map((tex) => (
          <div
            key={tex}
            className="max-w-full overflow-x-auto overflow-y-hidden px-1 py-1.5"
            tabIndex={0}
            role="group"
            aria-label={`Equation ${number}`}
            dangerouslySetInnerHTML={{ __html: render(tex, true) }}
          />
        ))}
      </div>
      <span className="shrink-0 text-xs text-muted-foreground" aria-hidden="true">
        ({number})
      </span>
    </div>
  )
}
