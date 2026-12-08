import { useState } from "react";
import { FileDown, FileText, Search } from "lucide-react";
import { Btn, PageHeader, Panel, Table, TypeTag, inputCls } from "@/components/wf";
import { exportTxnCsv, exportTxnPdf } from "@/lib/export";
import { DEPARTMENTS, useStore } from "@/lib/store";

export default function History() {
  const { txns, user } = useStore();
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [dept, setDept] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const rows = txns.filter(
    (t) =>
      (t.itemName.toLowerCase().includes(q.toLowerCase()) || t.user.toLowerCase().includes(q.toLowerCase())) &&
      (!type || t.type === type) &&
      (!dept || t.department === dept) &&
      (!from || t.date >= from) &&
      (!to || t.date <= to),
  );

  const restocked = rows.filter((t) => t.type === "RESTOCK");
  const consumed = rows.filter((t) => t.type === "CONSUME");
  const sum = (list: typeof rows) => list.reduce((a, t) => a + t.qty, 0);

  const cards = [
    { label: "Restock entries", value: restocked.length, sub: `${sum(restocked)} units received` },
    { label: "Consume entries", value: consumed.length, sub: `${sum(consumed)} units released` },
    { label: "Movements shown", value: rows.length, sub: "matching the filters" },
  ];

  const exportCtx = {
    name: user?.name ?? "",
    role: user?.role ?? "supervisor",
    scope: [
      dept || "All departments",
      type ? (type === "RESTOCK" ? "restocks only" : "consumption only") : "all movements",
      from ? `from ${from}` : "",
      to ? `to ${to}` : "",
      q.trim() ? `search "${q.trim()}"` : "",
    ]
      .filter(Boolean)
      .join(" · "),
  };

  return (
    <>
      <PageHeader
        title="Restock & consume history"
        desc="Every inventory movement across all departments, recorded by student assistants."
        actions={
          <>
            <Btn variant="outline" onClick={() => exportTxnCsv(rows, exportCtx)} disabled={!rows.length}>
              <FileDown className="h-4 w-4" /> Export CSV
            </Btn>
            <Btn variant="outline" onClick={() => exportTxnPdf(rows, exportCtx)} disabled={!rows.length}>
              <FileText className="h-4 w-4" /> Export PDF
            </Btn>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="rounded-lg border-2 border-neutral-300 bg-white p-5">
            <div className="text-3xl font-extrabold">{c.value}</div>
            <div className="text-sm font-semibold">{c.label}</div>
            <div className="text-xs text-neutral-500">{c.sub}</div>
          </div>
        ))}
      </div>

      <Panel>
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
            <input
              className={inputCls + " pl-9"}
              placeholder="Search item or user"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search history"
            />
          </div>
          <select className={inputCls} value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Department filter">
            <option value="">All departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
          <select className={inputCls} value={type} onChange={(e) => setType(e.target.value)} aria-label="Type filter">
            <option value="">All types</option>
            <option value="RESTOCK">Restock</option>
            <option value="CONSUME">Consume</option>
          </select>
          <input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
          <input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
        </div>
        <div className="-mx-5 -mb-5 border-t-2 border-neutral-200">
          <Table
            head={["Date", "Department", "Item", "Type", "Quantity", "Remarks", "Recorded by", "Request"]}
            empty={rows.length === 0}
          >
            {rows.map((t) => (
              <tr key={t.id}>
                <td className="whitespace-nowrap">{t.date}</td>
                <td className="font-semibold">{t.department}</td>
                <td className="font-semibold">{t.itemName}</td>
                <td><TypeTag type={t.type} /></td>
                <td className="font-bold">{t.type === "RESTOCK" ? "+" : "−"}{t.qty}</td>
                <td>{t.remarks}</td>
                <td>{t.user}</td>
                <td className="font-mono text-xs">{t.requestCode ?? "—"}</td>
              </tr>
            ))}
          </Table>
        </div>
      </Panel>
    </>
  );
}
