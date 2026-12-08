import { FormEvent, useState } from "react";
import { Btn, Field, FormMessage, Modal, inputCls } from "@/components/wf";
import { CATEGORIES, RestockRequest, Supply, useStore } from "@/lib/store";

export function RequestRestockDialog({ initialItemId, onClose }: { initialItemId?: string; onClose: () => void }) {
  const { supplies, user, createRequest } = useStore();
  const items = supplies.filter((s) => s.department === user?.department);
  const [itemId, setItemId] = useState(initialItemId ?? "");
  const [qty, setQty] = useState("");
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const item = items.find((s) => s.id === itemId);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const error = await createRequest(itemId, Number(qty), reason);
    if (error) return setErr(error);
    onClose();
  };

  return (
    <Modal title="New restock request" desc="Requests go to your department supervisor first." onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Supply item *">
          <select
            className={inputCls}
            value={itemId}
            onChange={(e) => setItemId(e.target.value)}
            autoFocus
          >
            <option value="">Select supply item</option>
            {items.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} — {s.qty} on hand
              </option>
            ))}
          </select>
        </Field>
        {item && (
          <div className="flex items-center justify-between rounded-md border-2 border-dashed border-neutral-300 bg-neutral-50 px-4 py-3 text-sm">
            <span className="text-neutral-600">On hand / minimum</span>
            <span className="font-extrabold">
              {item.qty} / {item.min}
            </span>
          </div>
        )}
        <Field label="Quantity requested *">
          <input
            type="number"
            min={1}
            className={inputCls}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            placeholder="0"
          />
        </Field>
        <Field label="Reason for restock *">
          <textarea
            className={inputCls + " h-24 py-2"}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Stock is below the minimum level for the week."
          />
        </Field>
        <FormMessage error={err} />
        <div className="flex gap-3 border-t-2 border-neutral-200 pt-4">
          <Btn type="submit">Submit request</Btn>
          <Btn type="button" variant="outline" onClick={onClose}>
            Cancel
          </Btn>
        </div>
      </form>
    </Modal>
  );
}

export function ConsumeDialog({ initialItemId, onClose }: { initialItemId?: string; onClose: () => void }) {
  const { supplies, user, consume } = useStore();
  const items = supplies.filter((s) => s.department === user?.department);
  const [itemId, setItemId] = useState(initialItemId ?? "");
  const [qty, setQty] = useState("");
  const [remarks, setRemarks] = useState("");
  const [err, setErr] = useState("");
  const item = items.find((s) => s.id === itemId);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const error = await consume(itemId, Number(qty), remarks);
    if (error) return setErr(error);
    onClose();
  };

  return (
    <Modal title="Consume supplies" desc="Record supplies released from the department inventory." onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Supply item *">
          <select className={inputCls} value={itemId} onChange={(e) => setItemId(e.target.value)} autoFocus>
            <option value="">Select supply item</option>
            {items.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} — {s.qty} on hand
              </option>
            ))}
          </select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Quantity *">
            <input type="number" min={1} className={inputCls} value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" />
          </Field>
          <Field label="Available">
            <input className={inputCls} value={item ? `${item.qty} units` : "—"} disabled />
          </Field>
        </div>
        <Field label="Purpose / remarks *">
          <textarea
            className={inputCls + " h-24 py-2"}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="e.g. Released to faculty for exam printing."
          />
        </Field>
        <FormMessage error={err} />
        <div className="flex gap-3 border-t-2 border-neutral-200 pt-4">
          <Btn type="submit">Record consumption</Btn>
          <Btn type="button" variant="outline" onClick={onClose}>
            Cancel
          </Btn>
        </div>
      </form>
    </Modal>
  );
}

export function ReceiveRestockDialog({ request, onClose }: { request: RestockRequest; onClose: () => void }) {
  const { receiveRestock } = useStore();
  const [qty, setQty] = useState(String(request.qty));
  const [remarks, setRemarks] = useState("");
  const [err, setErr] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const error = await receiveRestock(request.id, Number(qty), remarks);
    if (error) return setErr(error);
    onClose();
  };

  return (
    <Modal
      title={`Record restock · ${request.code}`}
      desc="Only student assistants can add received supplies to inventory."
      onClose={onClose}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-3 rounded-md border-2 border-dashed border-neutral-300 bg-neutral-50 p-4 text-sm sm:grid-cols-2">
          <div><span className="block text-xs font-bold uppercase tracking-wider text-neutral-500">Item</span>{request.itemName}</div>
          <div><span className="block text-xs font-bold uppercase tracking-wider text-neutral-500">Approved quantity</span>{request.qty}</div>
          <div><span className="block text-xs font-bold uppercase tracking-wider text-neutral-500">Requested by</span>{request.requestedBy}</div>
          <div><span className="block text-xs font-bold uppercase tracking-wider text-neutral-500">Supplies remarks</span>{request.suppliesRemarks || "—"}</div>
        </div>
        <Field label="Quantity received *" hint="Inventory increases by this amount.">
          <input type="number" min={1} className={inputCls} value={qty} onChange={(e) => setQty(e.target.value)} autoFocus />
        </Field>
        <Field label="Remarks">
          <textarea
            className={inputCls + " h-20 py-2"}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="e.g. Picked up from the supplies office."
          />
        </Field>
        <FormMessage error={err} />
        <div className="flex gap-3 border-t-2 border-neutral-200 pt-4">
          <Btn type="submit">Add to inventory</Btn>
          <Btn type="button" variant="outline" onClick={onClose}>
            Cancel
          </Btn>
        </div>
      </form>
    </Modal>
  );
}

export function SupplyItemDialog({ item, onClose }: { item?: Supply; onClose: () => void }) {
  const { addSupply, updateSupply } = useStore();
  const editing = !!item;
  const [name, setName] = useState(item?.name ?? "");
  const [category, setCategory] = useState(item?.category ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [qty, setQty] = useState(item ? String(item.qty) : "");
  const [min, setMin] = useState(item ? String(item.min) : "");
  const [err, setErr] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const error = editing
      ? await updateSupply(item!.id, { name, category, description, min: Number(min) })
      : await addSupply({ name, category, description, qty: Number(qty), min: Number(min) });
    if (error) return setErr(error);
    onClose();
  };

  return (
    <Modal
      title={editing ? "Edit supply item" : "Add supply item"}
      desc={editing ? "Stock levels change only through restock or consumption." : "Add an item to your department inventory."}
      onClose={onClose}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Supply name *">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Bond Paper A4" autoFocus />
        </Field>
        <Field label="Category *">
          <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Select category</option>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Description">
          <textarea
            className={inputCls + " h-20 py-2"}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Size, unit, notes"
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          {!editing && (
            <Field label="Opening quantity" hint="Recorded as an opening restock.">
              <input type="number" min={0} className={inputCls} value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" />
            </Field>
          )}
          <Field label="Minimum stock level *" hint="Low-stock alert threshold.">
            <input type="number" min={0} className={inputCls} value={min} onChange={(e) => setMin(e.target.value)} placeholder="0" />
          </Field>
        </div>
        <FormMessage error={err} />
        <div className="flex gap-3 border-t-2 border-neutral-200 pt-4">
          <Btn type="submit">{editing ? "Save changes" : "Add item"}</Btn>
          <Btn type="button" variant="outline" onClick={onClose}>
            Cancel
          </Btn>
        </div>
      </form>
    </Modal>
  );
}
