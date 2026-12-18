import type { Option } from "@sw/eligibility";

export interface FilterDef {
  name: string;
  label: string;
  options: Option[];
}

/** Server-rendered GET form, so filters work without JavaScript and are shareable as URLs. */
export function FilterBar({ action, filters, values, placeholder = "Search…" }: { action: string; filters: FilterDef[]; values: Record<string, string | undefined>; placeholder?: string }) {
  return (
    <form action={action} method="get" className="card mt-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[2fr_repeat(4,1fr)_auto]" role="search">
      <div>
        <label htmlFor="f-q" className="sr-only">Search</label>
        <input id="f-q" name="q" defaultValue={values.q ?? ""} className="input" placeholder={placeholder} />
      </div>
      {filters.map((f) => (
        <div key={f.name}>
          <label htmlFor={`f-${f.name}`} className="sr-only">{f.label}</label>
          <select id={`f-${f.name}`} name={f.name} defaultValue={values[f.name] ?? ""} className="input">
            <option value="">{f.label}: any</option>
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      ))}
      <div className="flex gap-2">
        <button className="btn-primary flex-1">Filter</button>
        <a href={action} className="btn-secondary">Clear</a>
      </div>
    </form>
  );
}
