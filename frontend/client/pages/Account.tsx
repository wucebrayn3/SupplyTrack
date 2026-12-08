import { LogOut } from "lucide-react";
import { Btn, PageHeader, Panel } from "@/components/wf";
import { ROLE_LABELS, formatDate, isOpen, useStore } from "@/lib/store";

const ABILITIES = {
  sa: [
    "Submit restock requests to the department supervisor",
    "Consume supplies and record stock-out movements",
    "Record received stock after supplies office approval",
    "Maintain the department inventory items",
  ],
  supervisor: [
    "Review and approve or decline SA restock requests",
    "Forward approved requests to the supplies office",
    "View the global restock and consume history",
    "Create and manage account access",
  ],
  supplies: [
    "Review restock requests forwarded by supervisors",
    "Approve requests for release to the department",
    "Decline requests with a reason returned to the supervisor",
  ],
};

export default function Account() {
  const { user, logout, txns, requests } = useStore();
  if (!user) return null;

  const mineTxns = txns.filter((t) => t.user === user.name && t.department === user.department);
  const mineRequests = requests.filter((r) => r.requestedById === user.id);
  const open = mineRequests.filter((r) => isOpen(r)).length;

  const rows = [
    ["Full name", user.name],
    ["Username", user.username],
    ["Role", ROLE_LABELS[user.role]],
    ["Department", user.department ?? "Central supplies office"],
    ["Email", user.email],
    ["Account created", formatDate(user.createdAt)],
    ["Status", user.active ? "Active" : "Inactive"],
  ];

  return (
    <>
      <PageHeader title="My account" desc="Your profile, access level and activity." />
      <div className="grid gap-6 xl:grid-cols-3">
        <Panel className="xl:col-span-2">
          <div className="mb-6 flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-neutral-300 text-2xl font-bold">
              {user.name[0]}
            </div>
            <div>
              <div className="text-lg font-bold">{user.name}</div>
              <div className="text-sm text-neutral-500">
                {ROLE_LABELS[user.role]}
                {user.department ? ` · ${user.department}` : ""}
              </div>
            </div>
          </div>
          <dl className="divide-y-2 divide-neutral-200 border-y-2 border-neutral-200">
            {rows.map(([k, v]) => (
              <div key={k} className="grid grid-cols-3 gap-3 py-3 text-sm">
                <dt className="font-semibold text-neutral-600">{k}</dt>
                <dd className="col-span-2">{v}</dd>
              </div>
            ))}
          </dl>
          <Btn variant="outline" onClick={logout} className="mt-6">
            <LogOut className="h-4 w-4" /> Log out
          </Btn>
        </Panel>

        <div className="space-y-6">
          <Panel title="Access">
            <ul className="list-disc space-y-2 pl-5 text-sm text-neutral-700">
              {ABILITIES[user.role].map((a) => <li key={a}>{a}</li>)}
            </ul>
          </Panel>
          <Panel title="Activity">
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-neutral-600">Restock / consume recorded</dt>
                <dd className="font-bold">{mineTxns.length}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-neutral-600">Requests submitted</dt>
                <dd className="font-bold">{mineRequests.length}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-neutral-600">Requests in progress</dt>
                <dd className="font-bold">{open}</dd>
              </div>
            </dl>
          </Panel>
        </div>
      </div>
    </>
  );
}
