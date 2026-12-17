import { cx } from "@/components/ui/cx";

/** A few side-by-side buttons where one is on, such as All / Equipment / Supplies. */
export function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 overflow-hidden rounded-lg border border-ink/25 bg-white">
      {options.map(([key, name]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}
          className={cx("min-h-11 px-4 whitespace-nowrap outline-offset-[-3px] transition-colors not-first:border-l not-first:border-ink/25", value === key ? "bg-ink text-white" : "hover:bg-ink/6")}>
          {name}
        </button>
      ))}
    </div>
  );
}
