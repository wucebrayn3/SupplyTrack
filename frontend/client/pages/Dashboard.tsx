import { useState } from "react";
import { AlertTriangle, Boxes, FileDown, FileText, PackageCheck, Inbox, PackageMinus, PackagePlus, Pencil, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { Btn, PageHeader, Panel, StatusTag, Table, TypeTag, inputCls } from "@/components/wf";
import { RequestRestockDialog, ConsumeDialog, ReceiveRestockDialog, SupplyItemDialog } from "@/components/dialogs";
import { exportInventoryCsv, exportInventoryPdf } from "@/lib/export";
import {
  CATEGORIES,
  ROLE_LABELS,
  RequestStatus,
  RestockRequest,
  Supply,
  canRestock,
  formatDate,
  isLow,
  isOpen,
  useStore,
} from "@/lib/store";

type DialogState =
  | { kind: "request"; item?: Supply }
  | { kind: "consume"; item?: Supply }
  | { kind: "receive"; request: RestockRequest }
  | { kind: "item" }
  | { kind: "edit"; item: Supply }
  | null;

export default function Dashboard() {
  const { user, supplies, txns, requests } = useStore();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [status, setStatus] = useState("");
  const [dialog, setDialog] = useState<DialogState>(null);

  if (!user || !user.department) return null;
  const sa = canRestock(user);
  const scoped = supplies.filter((s) => s.department === user.department);
  const deptTxns = txns.filter((t) => t.department === user.department);
  const deptRequests = requests.filter((r) => r.department === user.department);
  const low = scoped.filter(isLow).sort((a, b) => a.qty - a.min - (b.qty - b.min));
  const ready = deptRequests.filter((r) => r.status === "awaiting_restock");
  const openRequests = deptRequests.filter(isOpen);
  const units = scoped.reduce((a, s) => a + s.qty, 0);

  const rows = scoped.filter((s) => {
    const matchQ = s.name.toLowerCase().includes(q.toLowerCase()) || s.category.toLowerCase().includes(q.toLowerCase());
    const matchCat = !cat || s.category === cat;
    const matchStatus =
      !status ||
      (status === "low" && isLow(s)) ||
      (status === "out" && s.qty === 0) ||
      (status === "ok" && !isLow(s));
    return matchQ && matchCat && matchStatus;
  });

  const inventoryCtx = {
    name: user.name,
    role: user.role,
    scope: [
      `${user.department} department`,
      "inventory",
      q.trim() ? `search "${q.trim()}"` : "",
      cat || "",
      status ? `${status} stock` : "",
    ]
      .filter(Boolean)
      .join(" · "),
  };

  const cards = [
    { label: "Supply items", value: scoped.length, sub: "in this department", icon: Boxes },
    { label: "Units on hand", value: units, sub: "across all items", icon: PackageCheck },
    { label: "Low-stock items", value: low.length, sub: "at or below minimum", icon: AlertTriangle },
    { label: "Open requests", value: openRequests.length, sub: "in the approval flow", icon: Inbox },
  ];

  const statusLabel: Record<RequestStatus, string> = {
    pending_supervisor: "With supervisor",
    approved_supervisor: "Awaiting forward",
    pending_supplies: "With supplies",
    awaiting_restock: "Ready to restock",
    completed: "Completed",
    declined_supervisor: "Declined",
    declined_supplies: "Declined",
  };

  return (
    <>
      <PageHeader
        title="Inventory dashboard"
        desc={`${ROLE_LABELS[user.role]} · ${user.department} — inventory, restocking and consumption in one view.`}
        actions={
          sa ? (
            <>
              <Btn onClick={() => setDialog({ kind: "request" })}>
                <PackagePlus className="h-4 w-4" /> Request restock
              </Btn>
              <Btn variant="outline" onClick={() => setDialog({ kind: "consume" })}>
                <PackageMinus className="h-4 w-4" /> Consume supplies
              </Btn>
            </>
          ) : (
            <Btn to="/requests" variant="outline">
              <Inbox className="h-4 w-4" /> Review requests
            </Btn>
          )
        }
      />

      {low.length > 0 ? (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border-2 border-amber-500 bg-amber-50 p-4">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-700" />
          <p className="text-sm font-semibold text-amber-900">
            {low.length} item{low.length > 1 ? "s" : ""} at or below the minimum stock level
            {low.some((s) => s.qty === 0) ? " — one item is out of stock" : ""}.
          </p>
          {sa ? (
            <button
              onClick={() => setDialog({ kind: "request", item: low[0] })}
              className="ml-auto rounded border-2 border-neutral-900 bg-white px-3 py-1.5 text-xs font-bold hover:bg-neutral-900 hover:text-white"
            >
              Request restock
            </button>
          ) : (
            <Link to="/requests" className="ml-auto text-xs font-bold underline">
              Check restock requests
            </Link>
          )}
        </div>
      ) : (
        <div className="mb-6 flex items-center gap-3 rounded-lg border-2 border-emerald-600 bg-emerald-50 p-4">
          <PackageCheck className="h-5 w-5 shrink-0 text-emerald-700" />
          <p className="text-sm font-semibold text-emerald-900">All {user.department} supplies are above their minimum levels.</p>
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="flex items-center gap-4 rounded-lg border-2 border-neutral-300 bg-white p-5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-neutral-200">
              <c.icon className="h-5 w-5" />
            </div>
            <div>
              <div className="text-3xl font-extrabold">{c.value}</div>
              <div className="text-sm font-semibold">{c.label}</div>
              <div className="text-xs text-neutral-500">{c.sub}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel
          title="Department inventory"
          className="xl:col-span-2"
          action={
            <div className="flex flex-wrap items-center gap-1.5">
              <Btn
                onClick={() => exportInventoryCsv(rows, inventoryCtx)}
                variant="outline"
                className="h-8 px-2.5 text-xs"
                disabled={!rows.length}
                title="Export the items shown to CSV"
              >
                <FileDown className="h-3.5 w-3.5" /> CSV
              </Btn>
              <Btn
                onClick={() => exportInventoryPdf(rows, inventoryCtx)}
                variant="outline"
                className="h-8 px-2.5 text-xs"
                disabled={!rows.length}
                title="Export the items shown to PDF"
              >
                <FileText className="h-3.5 w-3.5" /> PDF
              </Btn>
              {sa ? (
                <Btn onClick={() => setDialog({ kind: "item" })} variant="outline" className="h-8 px-3 text-xs">
                  <Plus className="h-3.5 w-3.5" /> Add item
                </Btn>
              ) : (
                <span className="text-xs text-neutral-500">Read-only</span>
              )}
            </div>
          }
        >
          <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_150px_150px]">
            <input
              className={inputCls}
              placeholder="Search item or category"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search inventory"
            />
            <select className={inputCls} value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category filter">
              <option value="">All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status filter">
              <option value="">All statuses</option>
              <option value="low">Low stock</option>
              <option value="out">Out of stock</option>
              <option value="ok">In stock</option>
            </select>
          </div>
          <div className="-mx-5 -mb-5 border-t-2 border-neutral-200">
            <Table
              head={["Item", "Category", "On hand", "Minimum", "Status", ...(sa ? ["Actions"] : [])]}
              empty={rows.length === 0}
            >
              {rows.map((s) => (
                <tr key={s.id} className={isLow(s) ? "bg-amber-50/60" : undefined}>
                  <td>
                    <div className="font-semibold">{s.name}</div>
                    {s.description && <div className="text-xs text-neutral-500">{s.description}</div>}
                  </td>
                  <td>{s.category}</td>
                  <td className="font-bold">{s.qty}</td>
                  <td>{s.min}</td>
                  <td><StatusTag s={s} /></td>
                  {sa && (
                    <td>
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => setDialog({ kind: "request", item: s })}
                          className="rounded border-2 border-neutral-300 p-1.5 hover:bg-neutral-100"
                          title="Request restock"
                          aria-label={`Request restock for ${s.name}`}
                        >
                          <PackagePlus className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setDialog({ kind: "consume", item: s })}
                          className="rounded border-2 border-neutral-300 p-1.5 hover:bg-neutral-100"
                          title="Consume supplies"
                          aria-label={`Consume ${s.name}`}
                        >
                          <PackageMinus className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setDialog({ kind: "edit", item: s })}
                          className="rounded border-2 border-neutral-300 p-1.5 hover:bg-neutral-100"
                          title="Edit item"
                          aria-label={`Edit ${s.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </Table>
          </div>
        </Panel>

        <div className="space-y-6">
          <Panel
            title={`Low-stock alerts (${low.length})`}
            action={
              low.length > 0 ? (
                <button onClick={() => setStatus("low")} className="text-xs font-semibold underline">
                  View all
                </button>
              ) : undefined
            }
          >
            {low.length === 0 ? (
              <p className="text-sm text-neutral-500">Nothing needs replenishment right now.</p>
            ) : (
              <ul className="space-y-2.5">
                {low.slice(0, 5).map((s) => (
                  <li key={s.id} className="rounded-md border-2 border-neutral-300 bg-neutral-50 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">{s.name}</div>
                        <div className="text-xs text-neutral-500">
                          {s.qty} on hand · min {s.min}
                          {s.qty < s.min ? ` · short ${s.min - s.qty}` : ""}
                        </div>
                      </div>
                      {sa && (
                        <button
                          onClick={() => setDialog({ kind: "request", item: s })}
                          className="shrink-0 rounded border-2 border-neutral-900 px-2 py-1 text-xs font-bold hover:bg-neutral-900 hover:text-white"
                        >
                          Request
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title={`Approved · ready to restock (${ready.length})`}>
            {ready.length === 0 ? (
              <p className="text-sm text-neutral-500">No supplies-office approvals are waiting for restock.</p>
            ) : (
              <ul className="space-y-2.5">
                {ready.map((r) => (
                  <li key={r.id} className="rounded-md border-2 border-emerald-600 bg-emerald-50 p-3">
                    <div className="text-sm font-semibold">{r.itemName}</div>
                    <div className="text-xs text-neutral-600">
                      {r.qty} units · requested by {r.requestedBy} · {r.code}
                    </div>
                    {sa ? (
                      <button
                        onClick={() => setDialog({ kind: "receive", request: r })}
                        className="mt-2 rounded border-2 border-emerald-700 bg-white px-2 py-1 text-xs font-bold text-emerald-800 hover:bg-emerald-700 hover:text-white"
                      >
                        Record received stock
                      </button>
                    ) : (
                      <div className="mt-1 text-xs font-semibold text-emerald-800">Waiting for the SA to record the stock.</div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            title="Recent activity"
            action={
              user.role === "supervisor" ? (
                <Link to="/history" className="text-xs font-semibold underline">Full history</Link>
              ) : undefined
            }
          >
            {deptTxns.length === 0 ? (
              <p className="text-sm text-neutral-500">No restock or consume activity yet.</p>
            ) : (
              <ul className="divide-y divide-neutral-200">
                {deptTxns.slice(0, 6).map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-2 py-2.5 text-sm first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{t.itemName}</div>
                      <div className="text-xs text-neutral-500">
                        {formatDate(t.date)} · {t.user}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <TypeTag type={t.type} />
                      <span className="w-9 text-right font-bold">
                        {t.type === "RESTOCK" ? "+" : "−"}
                        {t.qty}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="My latest requests">
            {deptRequests.filter((r) => (sa ? r.requestedById === user.id : true)).length === 0 ? (
              <p className="text-sm text-neutral-500">No restock requests yet.</p>
            ) : (
              <ul className="space-y-2">
                {deptRequests
                  .filter((r) => (sa ? r.requestedById === user.id : true))
                  .slice(0, 4)
                  .map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-2 text-sm">
                      <div className="min-w-0">
                        <div className="truncate font-semibold">{r.itemName}</div>
                        <div className="text-xs text-neutral-500">{r.code} · {r.qty} units</div>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-neutral-600">{statusLabel[r.status]}</span>
                    </li>
                  ))}
              </ul>
            )}
            <Link to="/requests" className="mt-3 inline-block text-xs font-semibold underline">
              Open requests page
            </Link>
          </Panel>
        </div>
      </div>

      {dialog?.kind === "request" && (
        <RequestRestockDialog initialItemId={dialog.item?.id} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === "consume" && <ConsumeDialog initialItemId={dialog.item?.id} onClose={() => setDialog(null)} />}
      {dialog?.kind === "receive" && <ReceiveRestockDialog request={dialog.request} onClose={() => setDialog(null)} />}
      {dialog?.kind === "item" && <SupplyItemDialog onClose={() => setDialog(null)} />}
      {dialog?.kind === "edit" && <SupplyItemDialog item={dialog.item} onClose={() => setDialog(null)} />}
    </>
  );
}
