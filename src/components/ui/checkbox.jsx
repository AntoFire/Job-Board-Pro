import * as React from "react"
import { cn } from "@/lib/utils"
// import { Check } from "lucide-react"

const Checkbox = React.forwardRef(({ className, checked, onCheckedChange, ...props }, ref) => (
    <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        ref={ref}
        onClick={() => onCheckedChange && onCheckedChange(!checked)}
        className={cn(
            "peer h-4 w-4 shrink-0 rounded-sm border border-slate-200 border-slate-900 ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-slate-900 data-[state=checked]:text-slate-50",
            checked ? "bg-slate-900 text-white" : "bg-white",
            className
        )}
        {...props}
    >
        {checked && (
            <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3 w-3 mx-auto"
            >
                <polyline points="20 6 9 17 4 12" />
            </svg>
        )}
    </button>
))
Checkbox.displayName = "Checkbox"

export { Checkbox }
