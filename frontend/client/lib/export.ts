import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  ROLE_LABELS,
  RestockRequest,
  STATUS_LABELS,
  Supply,
  Txn,
  formatDate,
  formatDateTime,
} from "./store";

export interface ExportContext {
  name: string;
  role: keyof typeof ROLE_LABELS;
  scope: string;
}

export interface InventoryExportContext {
  name: string;
  role: keyof typeof ROLE_LABELS;
  scope: string;
}

type Column<T> = { header: string; value: (row: T) => string | number };

const supervisorDecision = (r: RestockRequest) =>
  r.status === "declined_supervisor" ? "Declined" : r.supervisorAt ? "Approved" : "Pending";

const suppliesDecision = (r: RestockRequest) =>
  r.status === "declined_supplies"
    ? "Declined"
    : r.suppliesAt
      ? "Approved"
      : r.status === "pending_supplies"
        ? "Pending"
        : "Not forwarded";

const trailText = (r: RestockRequest) =>
  r.events
    .map((e) => `${formatDateTime(e.at)} · ${e.action} · ${e.actor}${e.note ? ` — ${e.note}` : ""}`)
    .join(" | ");

const reasonAndRemarks = (r: RestockRequest) => {
  const lines = [`Reason: ${r.reason}`];
  if (r.supervisorRemarks) lines.push(`Supervisor: ${r.supervisorRemarks}`);
  if (r.suppliesRemarks) lines.push(`Supplies office: ${r.suppliesRemarks}`);
  return lines.join("\n");
};

const COLUMNS: Column<RestockRequest>[] = [
  { header: "Request code", value: (r) => r.code },
  { header: "Department", value: (r) => r.department },
  { header: "Item", value: (r) => r.itemName },
  { header: "Category", value: (r) => r.category },
  { header: "Quantity requested", value: (r) => r.qty },
  { header: "Status", value: (r) => STATUS_LABELS[r.status] },
  { header: "Requested by", value: (r) => r.requestedBy },
  { header: "Submitted at", value: (r) => formatDateTime(r.createdAt) },
  { header: "Reason", value: (r) => r.reason },
  { header: "Supervisor", value: (r) => r.supervisorName ?? "" },
  { header: "Supervisor decision", value: supervisorDecision },
  { header: "Supervisor remarks", value: (r) => r.supervisorRemarks ?? "" },
  { header: "Supervisor action at", value: (r) => (r.supervisorAt ? formatDateTime(r.supervisorAt) : "") },
  { header: "Forwarded at", value: (r) => (r.forwardedAt ? formatDateTime(r.forwardedAt) : "") },
  { header: "Supplies office", value: (r) => r.suppliesName ?? "" },
  { header: "Supplies decision", value: suppliesDecision },
  { header: "Supplies remarks", value: (r) => r.suppliesRemarks ?? "" },
  { header: "Supplies action at", value: (r) => (r.suppliesAt ? formatDateTime(r.suppliesAt) : "") },
  { header: "Quantity received", value: (r) => (r.receivedQty != null ? r.receivedQty : "") },
  { header: "Received at", value: (r) => (r.receivedAt ? formatDateTime(r.receivedAt) : "") },
  { header: "Approval trail", value: trailText },
];

const stockStatus = (s: Supply) => (s.qty === 0 ? "Out of stock" : s.qty <= s.min ? "Low stock" : "In stock");

const INVENTORY_COLUMNS: Column<Supply>[] = [
  { header: "Item", value: (s) => s.name },
  { header: "Category", value: (s) => s.category },
  { header: "Description", value: (s) => s.description },
  { header: "Department", value: (s) => s.department },
  { header: "On hand", value: (s) => s.qty },
  { header: "Minimum stock level", value: (s) => s.min },
  { header: "Shortfall", value: (s) => Math.max(s.min - s.qty, 0) },
  { header: "Status", value: stockStatus },
];

const TXN_COLUMNS: Column<Txn>[] = [
  { header: "Date", value: (t) => t.date },
  { header: "Department", value: (t) => t.department },
  { header: "Item", value: (t) => t.itemName },
  { header: "Type", value: (t) => t.type },
  { header: "Quantity", value: (t) => t.qty },
  { header: "Remarks", value: (t) => t.remarks },
  { header: "Recorded by", value: (t) => t.user },
  { header: "Request code", value: (t) => t.requestCode ?? "" },
];

const csvCell = (value: string | number) => {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

function toCsv<T>(columns: Column<T>[], rows: T[]) {
  const lines = [
    columns.map((c) => csvCell(c.header)).join(","),
    ...rows.map((row) => columns.map((c) => csvCell(c.value(row))).join(",")),
  ];
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

function pdfHeading(doc: jsPDF, title: string, ctx: ExportContext | InventoryExportContext, count: number) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(17);
  doc.text(title, 10, 15);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(90);
  doc.text(
    `${ctx.scope} · ${count} record${count === 1 ? "" : "s"} · generated ${formatDateTime(new Date().toISOString())}`,
    10,
    21,
  );
  doc.text(`Exported by ${ctx.name} (${ROLE_LABELS[ctx.role]})`, 10, 26);
}

function pdfFooters(doc: jsPDF, scope: string) {
  const pages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(120);
    doc.text(`SupplyTrack · DLL Supply Portal · ${scope}`, 10, pageHeight - 8);
    doc.text(`Page ${i} of ${pages}`, pageWidth - 10, pageHeight - 8, { align: "right" });
  }
}

export function buildRequestCsv(requests: RestockRequest[]) {
  return toCsv(COLUMNS, requests);
}

export function buildInventoryCsv(supplies: Supply[]) {
  return toCsv(INVENTORY_COLUMNS, supplies);
}

export function buildTxnCsv(txns: Txn[]) {
  return toCsv(TXN_COLUMNS, txns);
}

export function buildRequestsPdf(requests: RestockRequest[], ctx: ExportContext) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  pdfHeading(doc, "Restock request transactions", ctx, requests.length);

  autoTable(doc, {
    startY: 30,
    margin: { left: 10, right: 10, top: 30, bottom: 16 },
    head: [[
      "Code",
      "Dept",
      "Item",
      "Qty",
      "Status",
      "Requested by",
      "Submitted",
      "Supervisor",
      "Supplies office",
      "Received",
      "Reason and remarks",
    ]],
    body: requests.map((r) => [
      r.code,
      r.department,
      r.itemName,
      String(r.qty),
      STATUS_LABELS[r.status],
      r.requestedBy,
      formatDate(r.createdAt),
      `${r.supervisorName ?? "—"}\n${supervisorDecision(r)}`,
      `${r.suppliesName ?? "—"}\n${suppliesDecision(r)}`,
      `${r.receivedQty != null ? r.receivedQty : "—"}\n${r.receivedAt ? formatDate(r.receivedAt) : "—"}`,
      reasonAndRemarks(r),
    ]),
    styles: { fontSize: 7.4, cellPadding: 1.6, overflow: "linebreak", textColor: 30, lineColor: 200, lineWidth: 0.15 },
    headStyles: { fillColor: [23, 23, 23], textColor: 255, fontStyle: "bold", fontSize: 7.6 },
    alternateRowStyles: { fillColor: [246, 246, 246] },
    columnStyles: {
      0: { cellWidth: 19, fontStyle: "bold" },
      1: { cellWidth: 13 },
      2: { cellWidth: 36 },
      3: { cellWidth: 9, halign: "right" },
      4: { cellWidth: 22 },
      5: { cellWidth: 28 },
      6: { cellWidth: 19 },
      7: { cellWidth: 26 },
      8: { cellWidth: 26 },
      9: { cellWidth: 16 },
      10: { cellWidth: 63 },
    },
  });

  pdfFooters(doc, ctx.scope);
  return doc;
}

export function buildInventoryPdf(supplies: Supply[], ctx: InventoryExportContext) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  pdfHeading(doc, "Inventory report · stock on hand", ctx, supplies.length);

  const onHand = supplies.reduce((a, s) => a + s.qty, 0);
  const low = supplies.filter((s) => s.qty <= s.min).length;
  const out = supplies.filter((s) => s.qty === 0).length;
  doc.setFontSize(8);
  doc.setTextColor(60);
  doc.text(`${supplies.length} item(s) · ${onHand} units on hand · ${low} low-stock · ${out} out of stock`, 10, 30);

  autoTable(doc, {
    startY: 34,
    margin: { left: 10, right: 10, top: 34, bottom: 16 },
    head: [["Item", "Category", "Dept", "On hand", "Min", "Shortfall", "Status", "Description"]],
    body: supplies.map((s) => [
      s.name,
      s.category,
      s.department,
      String(s.qty),
      String(s.min),
      String(Math.max(s.min - s.qty, 0)),
      stockStatus(s),
      s.description,
    ]),
    styles: { fontSize: 8, cellPadding: 1.8, overflow: "linebreak", textColor: 30, lineColor: 200, lineWidth: 0.15 },
    headStyles: { fillColor: [23, 23, 23], textColor: 255, fontStyle: "bold", fontSize: 7.8 },
    alternateRowStyles: { fillColor: [246, 246, 246] },
    columnStyles: {
      0: { cellWidth: 62, fontStyle: "bold" },
      1: { cellWidth: 24 },
      2: { cellWidth: 16 },
      3: { cellWidth: 17, halign: "right" },
      4: { cellWidth: 14, halign: "right" },
      5: { cellWidth: 18, halign: "right" },
      6: { cellWidth: 24 },
      7: { cellWidth: 102 },
    },
  });

  pdfFooters(doc, ctx.scope);
  return doc;
}

export function buildTxnPdf(txns: Txn[], ctx: ExportContext) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  pdfHeading(doc, "Inventory transaction history", ctx, txns.length);

  const unitsIn = txns.filter((t) => t.type === "RESTOCK").reduce((a, t) => a + t.qty, 0);
  const unitsOut = txns.filter((t) => t.type === "CONSUME").reduce((a, t) => a + t.qty, 0);
  doc.setFontSize(8);
  doc.setTextColor(60);
  doc.text(`${unitsIn} units received · ${unitsOut} units released · net ${unitsIn - unitsOut}`, 10, 30);

  autoTable(doc, {
    startY: 34,
    margin: { left: 10, right: 10, top: 34, bottom: 16 },
    head: [["Date", "Dept", "Item", "Type", "Qty", "Remarks", "Recorded by", "Request"]],
    body: txns.map((t) => [
      formatDate(t.date),
      t.department,
      t.itemName,
      t.type === "RESTOCK" ? "Restock" : "Consume",
      `${t.type === "RESTOCK" ? "+" : "−"}${t.qty}`,
      t.remarks,
      t.user,
      t.requestCode ?? "—",
    ]),
    styles: { fontSize: 8, cellPadding: 1.8, overflow: "linebreak", textColor: 30, lineColor: 200, lineWidth: 0.15 },
    headStyles: { fillColor: [23, 23, 23], textColor: 255, fontStyle: "bold", fontSize: 7.8 },
    alternateRowStyles: { fillColor: [246, 246, 246] },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 16 },
      2: { cellWidth: 62, fontStyle: "bold" },
      3: { cellWidth: 22 },
      4: { cellWidth: 16, halign: "right" },
      5: { cellWidth: 76 },
      6: { cellWidth: 40 },
      7: { cellWidth: 23 },
    },
  });

  pdfFooters(doc, ctx.scope);
  return doc;
}

const stamp = () => new Date().toISOString().slice(0, 10);

const saveBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export function exportRequestsCsv(requests: RestockRequest[], ctx: ExportContext) {
  const csv = buildRequestCsv(requests);
  saveBlob(new Blob([csv], { type: "text/csv;charset=utf-8;" }), `supplytrack-requests-${stamp()}.csv`);
}

export function exportRequestsPdf(requests: RestockRequest[], ctx: ExportContext) {
  buildRequestsPdf(requests, ctx).save(`supplytrack-requests-${stamp()}.pdf`);
}

export function exportInventoryCsv(supplies: Supply[], ctx: InventoryExportContext) {
  const csv = buildInventoryCsv(supplies);
  saveBlob(new Blob([csv], { type: "text/csv;charset=utf-8;" }), `supplytrack-inventory-${stamp()}.csv`);
}

export function exportInventoryPdf(supplies: Supply[], ctx: InventoryExportContext) {
  buildInventoryPdf(supplies, ctx).save(`supplytrack-inventory-${stamp()}.pdf`);
}

export function exportTxnCsv(txns: Txn[], ctx: ExportContext) {
  const csv = buildTxnCsv(txns);
  saveBlob(new Blob([csv], { type: "text/csv;charset=utf-8;" }), `supplytrack-history-${stamp()}.csv`);
}

export function exportTxnPdf(txns: Txn[], ctx: ExportContext) {
  buildTxnPdf(txns, ctx).save(`supplytrack-history-${stamp()}.pdf`);
}
