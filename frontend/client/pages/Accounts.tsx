import { FormEvent, useState } from "react";
import { Pencil, Plus, UserMinus, UserCheck } from "lucide-react";
import { Btn, Field, FormMessage, Modal, PageHeader, Panel, Table, inputCls } from "@/components/wf";
import { DEPARTMENTS, Department, ROLE_LABELS, User, useStore } from "@/lib/store";

type DialogState = { mode: "sa" | "supervisor" } | { mode: "edit"; account: User } | null;

function AccountDialog({ state, onClose }: { state: NonNullable<DialogState>; onClose: () => void }) {
  const { user, users, createAccount, updateAccount } = useStore();
  const editing = state.mode === "edit" ? state.account : null;
  const vacant = DEPARTMENTS.filter(
    (d) => !users.some((u) => u.role === "supervisor" && u.department === d && u.active),
  );
  const [name, setName] = useState(editing?.name ?? "");
  const [username, setUsername] = useState(editing?.username ?? "");
  const [email, setEmail] = useState(editing?.email ?? "");
  const [password, setPassword] = useState("");
  const [department, setDepartment] = useState<Department>(
    editing?.department ?? (state.mode === "sa" ? (user?.department as Department) : vacant[0] ?? "BSIT"),
  );
  const [err, setErr] = useState("");

  if (!user) return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const error = editing
      ? await updateAccount(editing.id, { name, email, password: password || undefined })
      : await createAccount({
          name,
          username,
          email,
          role: state.mode === "sa" ? "sa" : "supervisor",
          department,
          password,
        });
    if (error) return setErr(error);
    onClose();
  };

  return (
    <Modal
      title={editing ? "Edit account" : state.mode === "sa" ? "New student assistant account" : "New supervisor account"}
      desc={
        editing
          ? editing.role === "supervisor"
            ? "Update your own profile details."
            : `Manage the ${editing.department} SA account.`
          : state.mode === "sa"
            ? `The account is created under ${user.department}.`
            : "A department can only have one supervisor."
      }
      onClose={onClose}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Full name *">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Username *">
            <input className={inputCls} value={username} onChange={(e) => setUsername(e.target.value)} disabled={!!editing} />
          </Field>
          <Field label="Role">
            <input
              className={inputCls}
              value={editing ? ROLE_LABELS[editing.role] : state.mode === "sa" ? ROLE_LABELS.sa : ROLE_LABELS.supervisor}
              disabled
            />
          </Field>
        </div>
        <Field label="Email *">
          <input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Department">
            <select
              className={inputCls}
              value={department}
              onChange={(e) => setDepartment(e.target.value as Department)}
              disabled={!!editing || state.mode === "sa"}
            >
              {(state.mode === "sa" ? [user.department as Department] : editing ? [department] : vacant).map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </Field>
          <Field label={editing ? "New password" : "Password *"} hint={editing ? "Leave blank to keep the current password." : undefined}>
            <input type="password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
        </div>
        <FormMessage error={err} />
        <div className="flex gap-3 border-t-2 border-neutral-200 pt-4">
          <Btn type="submit">{editing ? "Save changes" : "Create account"}</Btn>
          <Btn type="button" variant="outline" onClick={onClose}>Cancel</Btn>
        </div>
      </form>
    </Modal>
  );
}

export default function Accounts() {
  const { user, users, setAccountActive } = useStore();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [err, setErr] = useState("");

  if (!user || user.role !== "supervisor" || !user.department) return null;

  const sas = users
    .filter((u) => u.role === "sa" && u.department === user.department)
    .sort((a, b) => a.name.localeCompare(b.name));
  const supervisors = users
    .filter((u) => u.role === "supervisor")
    .sort((a, b) => (a.department ?? "").localeCompare(b.department ?? ""));
  const vacant = DEPARTMENTS.filter((d) => !users.some((u) => u.role === "supervisor" && u.department === d));

  const toggle = async (id: string, active: boolean) => {
    const error = await setAccountActive(id, active);
    setErr(error ?? "");
  };

  return (
    <>
      <PageHeader
        title="Account management"
        desc="Create and manage student assistant accounts in your department, and view supervisor accounts."
        actions={
          <Btn onClick={() => setDialog({ mode: "sa" })}>
            <Plus className="h-4 w-4" /> New SA account
          </Btn>
        }
      />

      {err && <div className="mb-5"><FormMessage error={err} /></div>}

      <div className="space-y-6">
        <Panel title={`Student assistants · ${user.department}`}>
          <div className="-m-5">
            <Table head={["Name", "Username", "Email", "Created", "Status", "Actions"]} empty={sas.length === 0}>
              {sas.map((a) => (
                <tr key={a.id}>
                  <td className="font-semibold">{a.name}</td>
                  <td>{a.username}</td>
                  <td>{a.email}</td>
                  <td className="whitespace-nowrap">{new Date(a.createdAt).toLocaleDateString()}</td>
                  <td>
                    <span
                      className={
                        "inline-block rounded border-2 px-2 py-0.5 text-xs font-bold uppercase " +
                        (a.active ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-neutral-400 bg-neutral-100 text-neutral-600")
                      }
                    >
                      {a.active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setDialog({ mode: "edit", account: a })}
                        className="inline-flex items-center gap-1 rounded border-2 border-neutral-300 px-2 py-1 text-xs font-bold hover:bg-neutral-100"
                      >
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </button>
                      <button
                        onClick={() => toggle(a.id, !a.active)}
                        className="inline-flex items-center gap-1 rounded border-2 border-neutral-300 px-2 py-1 text-xs font-bold hover:bg-neutral-100"
                      >
                        {a.active ? <UserMinus className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
                        {a.active ? "Deactivate" : "Reactivate"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          </div>
        </Panel>

        <Panel
          title="Supervisors"
          action={
            vacant.length > 0 ? (
              <button
                onClick={() => setDialog({ mode: "supervisor" })}
                className="inline-flex items-center gap-1 rounded border-2 border-neutral-900 px-2.5 py-1 text-xs font-bold hover:bg-neutral-900 hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" /> Add supervisor
              </button>
            ) : (
              <span className="text-xs text-neutral-500">One supervisor per department</span>
            )
          }
        >
          <div className="-m-5">
            <Table head={["Department", "Name", "Username", "Email", "Status", "Actions"]}>
              {supervisors.map((a) => (
                <tr key={a.id}>
                  <td className="font-semibold">{a.department}</td>
                  <td>{a.name}{a.id === user.id && <span className="ml-2 text-xs text-neutral-500">(you)</span>}</td>
                  <td>{a.username}</td>
                  <td>{a.email}</td>
                  <td>
                    <span className="inline-block rounded border-2 border-neutral-400 px-2 py-0.5 text-xs font-bold uppercase text-neutral-600">
                      {a.active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td>
                    {a.id === user.id ? (
                      <button
                        onClick={() => setDialog({ mode: "edit", account: a })}
                        className="inline-flex items-center gap-1 rounded border-2 border-neutral-300 px-2 py-1 text-xs font-bold hover:bg-neutral-100"
                      >
                        <Pencil className="h-3.5 w-3.5" /> Edit profile
                      </button>
                    ) : (
                      <span className="text-xs text-neutral-500">View only</span>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          </div>
        </Panel>

        <div className="rounded-lg border-2 border-dashed border-neutral-300 bg-white p-5 text-sm text-neutral-600">
          <p className="font-semibold text-neutral-800">Account rules</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>You can create and manage SA accounts only for <b>{user.department}</b>.</li>
            <li>Each department has exactly one supervisor. Supervisors can create an account for a department without one.</li>
            <li>Supervisors cannot deactivate their own account or manage other departments' student assistants.</li>
          </ul>
        </div>
      </div>

      {dialog && <AccountDialog state={dialog} onClose={() => setDialog(null)} />}
    </>
  );
}
