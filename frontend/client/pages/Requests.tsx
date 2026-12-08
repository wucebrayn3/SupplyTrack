import { useState } from "react";
import { CheckCircle2, FileDown, FileText, Plus, Search } from "lucide-react";
import {
  Btn,
  Field,
  FormMessage,
  Modal,
  PageHeader,
  Panel,
  RequestTag,
  Table,
  inputCls,
} from "@/components/wf";
import { RequestRestockDialog } from "@/components/dialogs";
import { exportRequestsCsv, exportRequestsPdf } from "@/lib/export";
import {
  RequestStatus,
  RestockRequest,
  formatDate,
  formatDateTime,
  requestBucket,
  useStore,
} from "@/lib/store";

type Bucket = "all" | "open" | "completed" | "declined";

const priority: Record<RequestStatus, number> = {
  pending_supervisor: 0,
  approved_supervisor: 1,
  pending_supplies: 2,
  awaiting_restock: 3,
  declined_supervisor: 4,
  declined_supplies: 5,
  completed: 6,
};

function nextStep(req: RestockRequest, role: string) {
  switch (req.status) {
    case "pending_supervisor":
      return role === "supervisor"
        ? "Review this request and approve it or decline with a reason."
        : "Waiting for the department supervisor to review this request.";
    case "approved_supervisor":
      return "Approved by the supervisor. It must now be forwarded to the supplies office.";
    case "pending_supplies":
      return "Forwarded to the central supplies office. Waiting for their approval or decline.";
    case "awaiting_restock":
      return "Approved by the supplies office. The student assistant records the received stock next.";
    case "completed":
      return "Completed. The restock was recorded in the department inventory.";
    case "declined_supervisor":
      return "The supervisor declined this request. The reason is shown above.";
    case "declined_supplies":
      return "The supplies office declined this request. The reason is shown above.";
  }
}

function RequestDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const {
    user,
    requests,
    supervisorApprove,
    supervisorDecline,
    forwardRequest,
    suppliesApprove,
    suppliesDecline,
    receiveRestock,
  } = useStore();
  const req = requests.find((r) => r.id === id);
  const [remarks, setRemarks] = useState("");
  const [qty, setQty] = useState(req ? String(req.qty) : "");
  const [err, setErr] = useState("");

  if (!user || !req) return null;
  const supervisorHere = user.role === "supervisor" && req.department === user.department;
  const suppliesHere = user.role === "supplies";
  const saHere = user.role === "sa" && req.requestedById === user.id;
  const declineReason =
    req.status === "declined_supplies" ? req.suppliesRemarks : req.status === "declined_supervisor" ? req.supervisorRemarks : "";

  const run = async (fn: () => Promise<string | null>) => {
    const error = await fn();
    if (error) setErr(error);
    else onClose();
  };

  return (
    <Modal title={`Restock request ${req.code}`} desc={`${req.department} · submitted ${formatDate(req.createdAt)}`} onClose={onClose} wide>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <RequestTag status={req.status} />
          <span className="text-xs text-neutral-500">{nextStep(req, user.role)}</span>
        </div>

        <dl className="grid gap-3 rounded-md border-2 border-neutral-300 bg-neutral-50 p-4 text-sm sm:grid-cols-2">
          <div><dt className="text-xs font-bold uppercase tracking-wider text-neutral-500">Item</dt><dd className="font-semibold">{req.itemName}</dd></div>
          <div><dt className="text-xs font-bold uppercase tracking-wider text-neutral-500">Category</dt><dd>{req.category}</dd></div>
          <div><dt className="text-xs font-bold uppercase tracking-wider text-neutral-500">Quantity requested</dt><dd className="font-semibold">{req.qty}</dd></div>
          <div><dt className="text-xs font-bold uppercase tracking-wider text-neutral-500">Department</dt><dd>{req.department}</dd></div>
          <div><dt className="text-xs font-bold uppercase tracking-wider text-neutral-500">Requested by</dt><dd>{req.requestedBy}</dd></div>
          <div><dt className="text-xs font-bold uppercase tracking-wider text-neutral-500">Reason</dt><dd>{req.reason}</dd></div>
          {req.receivedQty != null && (
            <div><dt className="text-xs font-bold uppercase tracking-wider text-neutral-500">Quantity received</dt><dd className="font-semibold">{req.receivedQty}</dd></div>
          )}
        </dl>

        {declineReason && (
          <div className="rounded-md border-2 border-rose-500 bg-rose-50 p-4 text-sm">
            <div className="text-xs font-bold uppercase tracking-wider text-rose-700">Decline reason</div>
            <p className="mt-1 font-medium text-rose-900">{declineReason}</p>
          </div>
        )}

        <div>
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-neutral-700">Approval trail</h3>
          <ol className="relative space-y-4 border-l-2 border-neutral-200 pl-5">
            {req.events.map((e, i) => (
              <li key={i} className="relative">
                <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-neutral-900 bg-white" />
                <div className="text-sm font-semibold">{e.action}</div>
                <div className="text-xs text-neutral-500">{e.actor} · {formatDateTime(e.at)}</div>
                {e.note && <p className="mt-1 rounded bg-neutral-100 px-2 py-1 text-xs text-neutral-700">{e.note}</p>}
              </li>
            ))}
          </ol>
        </div>

        {supervisorHere && req.status === "pending_supervisor" && (
          <div className="space-y-3 border-t-2 border-neutral-200 pt-4">
            <Field label="Supervisor remarks" hint="Required when declining the request.">
              <textarea
                className={inputCls + " h-20 py-2"}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g. Approved for this month's allocation."
              />
            </Field>
            <FormMessage error={err} />
            <div className="flex flex-wrap gap-2">
              <Btn onClick={() => run(() => supervisorApprove(req.id, remarks))}>
                <CheckCircle2 className="h-4 w-4" /> Approve request
              </Btn>
              <Btn variant="danger" onClick={() => run(() => supervisorDecline(req.id, remarks))}>
                Decline with reason
              </Btn>
            </div>
          </div>
        )}

        {supervisorHere && req.status === "approved_supervisor" && (
          <div className="space-y-3 border-t-2 border-neutral-200 pt-4">
            <p className="text-sm text-neutral-600">
              You approved this request{req.supervisorRemarks ? `: “${req.supervisorRemarks}”` : "."} Forward it to the central
              supplies office for final approval.
            </p>
            <FormMessage error={err} />
            <Btn onClick={() => run(() => forwardRequest(req.id))}>Forward to supplies office</Btn>
          </div>
        )}

        {suppliesHere && req.status === "pending_supplies" && (
          <div className="space-y-3 border-t-2 border-neutral-200 pt-4">
            <p className="text-sm text-neutral-600">
              Supervisor <b>{req.supervisorName}</b> approved and forwarded this request for {req.department}.
            </p>
            <Field label="Supplies office remarks" hint="Required when declining the request.">
              <textarea
                className={inputCls + " h-20 py-2"}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g. Approved for pickup, or why the request is declined."
              />
            </Field>
            <FormMessage error={err} />
            <div className="flex flex-wrap gap-2">
              <Btn onClick={() => run(() => suppliesApprove(req.id, remarks))}>
                <CheckCircle2 className="h-4 w-4" /> Approve request
              </Btn>
              <Btn variant="danger" onClick={() => run(() => suppliesDecline(req.id, remarks))}>
                Decline with reason
              </Btn>
            </div>
          </div>
        )}

        {saHere && req.status === "awaiting_restock" && (
          <div className="space-y-3 border-t-2 border-neutral-200 pt-4">
            <p className="text-sm text-neutral-600">
              The supplies office approved this request. Record the quantity you received to update the inventory.
            </p>
            <Field label="Quantity received">
              <input type="number" min={1} className={inputCls} value={qty} onChange={(e) => setQty(e.target.value)} />
            </Field>
            <Field label="Remarks">
              <input
                className={inputCls}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g. Picked up from the supplies office"
              />
            </Field>
            <FormMessage error={err} />
            <Btn onClick={() => run(() => receiveRestock(req.id, Number(qty), remarks))}>Record received stock</Btn>
          </div>
        )}

        <div className="flex justify-end border-t-2 border-neutral-200 pt-4">
          <Btn variant="outline" onClick={onClose}>Close</Btn>
        </div>
      </div>
    </Modal>
  );
}

export default function Requests() {
  const { user, requests } = useStore();
  const [bucket, setBucket] = useState<Bucket>("all");
  const [q, setQ] = useState("");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);

  if (!user) return null;

  const scoped =
    user.role === "sa"
      ? requests.filter((r) => r.requestedById === user.id)
      : user.role === "supervisor"
        ? requests.filter((r) => r.department === user.department)
        : requests;

  const counts = {
    all: scoped.length,
    open: scoped.filter((r) => requestBucket(r.status) === "open").length,
    completed: scoped.filter((r) => requestBucket(r.status) === "completed").length,
    declined: scoped.filter((r) => requestBucket(r.status) === "declined").length,
  };

  const rows = scoped
    .filter((r) => bucket === "all" || requestBucket(r.status) === bucket)
    .filter(
      (r) =>
        r.itemName.toLowerCase().includes(q.toLowerCase()) ||
        r.code.toLowerCase().includes(q.toLowerCase()) ||
        r.requestedBy.toLowerCase().includes(q.toLowerCase()),
    )
    .sort((a, b) => priority[a.status] - priority[b.status] || +new Date(b.createdAt) - +new Date(a.createdAt));

  const isSupervisor = user.role === "supervisor";
  const isSupplies = user.role === "supplies";

  const head = [
    "Code",
    ...(isSupplies ? ["Department"] : []),
    "Item",
    "Qty",
    "Requested by",
    "Submitted",
    "Status",
    "Actions",
  ];

  const exportCtx = {
    name: user.name,
    role: user.role,
    scope: `${isSupervisor ? `${user.department} department` : "All departments"} · ${bucket} requests${
      q.trim() ? ` · search "${q.trim()}"` : ""
    }`,
  };

  const title = isSupervisor ? "Department requests" : isSupplies ? "Restock requests" : "My restock requests";
  const desc = isSupervisor
    ? "Respond to student assistant requests, then forward approved ones to the supplies office."
    : isSupplies
      ? "Requests forwarded by department supervisors. Approve, or decline with a reason."
      : "Track every restock request you submitted and the result from the supplies office.";

  return (
    <>
      <PageHeader
        title={title}
        desc={desc}
        actions={
          user.role === "sa" ? (
            <Btn onClick={() => setNewOpen(true)}>
              <Plus className="h-4 w-4" /> New request
            </Btn>
          ) : (
            <>
              <Btn variant="outline" onClick={() => exportRequestsCsv(rows, exportCtx)} disabled={!rows.length}>
                <FileDown className="h-4 w-4" /> Export CSV
              </Btn>
              <Btn variant="outline" onClick={() => exportRequestsPdf(rows, exportCtx)} disabled={!rows.length}>
                <FileText className="h-4 w-4" /> Export PDF
              </Btn>
            </>
          )
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        {(["all", "open", "completed", "declined"] as Bucket[]).map((b) => (
          <button
            key={b}
            onClick={() => setBucket(b)}
            className={
              "rounded-md border-2 px-3 py-1.5 text-xs font-bold capitalize transition-colors " +
              (bucket === b
                ? "border-neutral-900 bg-neutral-900 text-white"
                : "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100")
            }
          >
            {b} ({counts[b]})
          </button>
        ))}
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
          <input
            className={inputCls + " pl-9"}
            placeholder="Search code, item or requester"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search requests"
          />
        </div>
      </div>

      {isSupervisor && counts.open > 0 && (
        <div className="mb-5 rounded-lg border-2 border-amber-500 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
          {scoped.filter((r) => r.status === "pending_supervisor").length} request(s) await your review;{" "}
          {scoped.filter((r) => r.status === "approved_supervisor").length} approved request(s) still need forwarding.
        </div>
      )}
      {isSupplies && counts.open > 0 && (
        <div className="mb-5 rounded-lg border-2 border-amber-500 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
          {scoped.filter((r) => r.status === "pending_supplies").length} request(s) are waiting for supplies office action.
        </div>
      )}

      <Panel>
        <div className="-m-5">
          <Table head={head} empty={rows.length === 0}>
            {rows.map((r) => {
              const actionable = isSupervisor
                ? r.status === "pending_supervisor" || r.status === "approved_supervisor"
                : isSupplies
                  ? r.status === "pending_supplies"
                  : user.role === "sa" && r.status === "awaiting_restock";
              return (
                <tr key={r.id}>
                  <td className="whitespace-nowrap font-mono text-xs font-bold">{r.code}</td>
                  {isSupplies && <td className="font-semibold">{r.department}</td>}
                  <td>
                    <div className="font-semibold">{r.itemName}</div>
                    <div className="text-xs text-neutral-500">{r.category}</div>
                  </td>
                  <td className="font-bold">{r.qty}</td>
                  <td>{r.requestedBy}</td>
                  <td className="whitespace-nowrap">{formatDate(r.createdAt)}</td>
                  <td><RequestTag status={r.status} /></td>
                  <td>
                    <button
                      onClick={() => setDetailId(r.id)}
                      className={
                        actionable
                          ? "rounded border-2 border-neutral-900 bg-neutral-900 px-2.5 py-1 text-xs font-bold text-white hover:bg-neutral-700"
                          : "rounded border-2 border-neutral-400 px-2.5 py-1 text-xs font-bold hover:bg-neutral-100"
                      }
                    >
                      {actionable ? "Review" : "View"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </Table>
        </div>
      </Panel>

      {detailId && <RequestDetail key={detailId} id={detailId} onClose={() => setDetailId(null)} />}
      {newOpen && <RequestRestockDialog onClose={() => setNewOpen(false)} />}
    </>
  );
}
