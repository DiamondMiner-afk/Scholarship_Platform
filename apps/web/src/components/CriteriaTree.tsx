import type { EvalResult, Outcome } from "@sw/eligibility";

const ICON: Record<Outcome, { sym: string; cls: string; sr: string }> = {
  PASS: { sym: "✓", cls: "bg-emerald-100 text-emerald-800", sr: "Met" },
  FAIL: { sym: "✗", cls: "bg-rose-100 text-rose-800", sr: "Not met" },
  UNKNOWN: { sym: "?", cls: "bg-amber-100 text-amber-900", sr: "Missing information" },
};

export function OutcomeIcon({ outcome }: { outcome: Outcome }) {
  const i = ICON[outcome];
  return (
    <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-sm font-bold ${i.cls}`}>
      <span aria-hidden>{i.sym}</span>
      <span className="sr-only">{i.sr}</span>
    </span>
  );
}

/** Per-criterion result: met ✓, not met ✗, or missing information ? (design doc §2.4). */
export function CriteriaTree({ node, showStatus = true, depth = 0 }: { node: EvalResult; showStatus?: boolean; depth?: number }) {
  if (node.kind === "leaf") {
    return (
      <li className="flex items-start gap-3 py-1.5">
        {showStatus ? <OutcomeIcon outcome={node.outcome} /> : <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />}
        <div className="text-sm">
          <p className="text-slate-900">{node.text}</p>
          {showStatus && node.studentValue !== null && (
            <p className="text-xs text-slate-500">
              You: {node.studentValue}
              {node.gap && <span className="ml-1 font-medium text-rose-700">({node.gap})</span>}
            </p>
          )}
        </div>
      </li>
    );
  }
  const inner = (
    <ul className={depth > 0 ? "ml-3 border-l-2 border-slate-200 pl-3" : ""}>
      {node.children.map((c, i) => <CriteriaTree key={i} node={c} showStatus={showStatus} depth={depth + 1} />)}
    </ul>
  );
  return (
    <li className="py-1.5">
      <div className="flex items-center gap-3">
        {showStatus ? <OutcomeIcon outcome={node.outcome} /> : <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-slate-400" />}
        <p className="text-sm font-medium text-slate-800">{node.text}</p>
      </div>
      <div className="mt-1 ml-3">{inner}</div>
    </li>
  );
}

export function CriteriaList({ node, showStatus = true }: { node: EvalResult; showStatus?: boolean }) {
  return <ul className="divide-y divide-slate-100">{node.kind === "group" && node.mode === "ALL" ? node.children.map((c, i) => <CriteriaTree key={i} node={c} showStatus={showStatus} depth={1} />) : <CriteriaTree node={node} showStatus={showStatus} depth={1} />}</ul>;
}
