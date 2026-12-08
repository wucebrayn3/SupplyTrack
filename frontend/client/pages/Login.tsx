import { FormEvent, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Logo } from "@/components/AppLayout";
import { Btn, Field, inputCls } from "@/components/wf";
import { useStore } from "@/lib/store";

const DEMOS = [
  { label: "Supervisor · BSIT", username: "sup.bsit", password: "super123" },
  { label: "Supervisor · BSA", username: "sup.bsa", password: "super123" },
  { label: "Supervisor · BSPA", username: "sup.bspa", password: "super123" },
  { label: "Supervisor · BSSW", username: "sup.bssw", password: "super123" },
  { label: "Supervisor · BTVTEd", username: "sup.btvted", password: "super123" },
  { label: "Student Assistant · BSIT", username: "sa.santos", password: "assist123" },
  { label: "Student Assistant · BSA", username: "sa.cruz", password: "assist123" },
  { label: "Supplies Office", username: "supplies.office", password: "supply123" },
];

export default function Login() {
  const { user, login } = useStore();
  const nav = useNavigate();
  const loc = useLocation() as any;
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [err, setErr] = useState("");
  if (user) return <Navigate to={user.role === "supplies" ? "/requests" : "/"} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!u.trim() || !p) return setErr("Enter both username and password.");
    const res = await login(u, p);
    if (res.ok === false) return setErr(res.error);
    nav(loc.state?.from || (res.role === "supplies" ? "/requests" : "/"), { replace: true });
  };

  return (
    <div className="grid min-h-screen bg-neutral-100 lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-neutral-900 p-12 text-white lg:flex">
        <Logo dark />
        <div>
          <h1 className="max-w-md text-4xl font-extrabold leading-tight tracking-tight">
            Request, approve, and restock in one place.
          </h1>
          <ol className="mt-8 max-w-md space-y-4 text-sm text-neutral-300">
            <li className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-neutral-600 text-xs font-bold">
                1
              </span>
              <span><b className="text-white">Student Assistant</b> submits a restock request with a reason.</span>
            </li>
            <li className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-neutral-600 text-xs font-bold">
                2
              </span>
              <span><b className="text-white">Supervisor</b> approves the request, then forwards it to the supplies office.</span>
            </li>
            <li className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-neutral-600 text-xs font-bold">
                3
              </span>
              <span>
                <b className="text-white">Supplies office</b> approves or declines with a reason. The result returns to the
                supervisor and the requesting SA, who records the received stock.
              </span>
            </li>
          </ol>
        </div>
        <p className="text-xs text-neutral-500">Dalubhasaan ng Lungsod ng Lucena · Supply Management</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-md rounded-lg border-2 border-neutral-300 bg-white p-8" noValidate>
          <div className="mb-6 lg:hidden"><Logo /></div>
          <h2 className="text-2xl font-bold">Sign in</h2>
          <p className="mb-6 mt-1 text-sm text-neutral-500">Use your department account to continue.</p>
          <div className="space-y-4">
            <Field label="Username">
              <input
                className={inputCls}
                value={u}
                onChange={(e) => setU(e.target.value)}
                placeholder="e.g. sa.santos"
                autoComplete="username"
              />
            </Field>
            <Field label="Password">
              <input
                type="password"
                className={inputCls}
                value={p}
                onChange={(e) => setP(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
              />
            </Field>
            {err && (
              <p role="alert" className="rounded-md border-2 border-rose-500 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-800">
                {err}
              </p>
            )}
            <Btn type="submit" className="w-full">Log in</Btn>
          </div>
          <div className="mt-6 rounded-md border-2 border-dashed border-neutral-300 p-3">
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-neutral-600">Demo accounts</div>
            <ul className="space-y-1.5">
              {DEMOS.map((d) => (
                <li key={d.username}>
                  <button
                    type="button"
                    onClick={() => {
                      setU(d.username);
                      setP(d.password);
                      setErr("");
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded px-1 py-1 text-left text-xs text-neutral-600 hover:bg-neutral-100"
                  >
                    <span className="font-semibold">{d.label}</span>
                    <span className="text-neutral-500">{d.username}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-2 border-t border-neutral-200 pt-2 text-[11px] text-neutral-500">
              Click a demo account to fill the form. Passwords: super123 (supervisors), assist123 (SA), supply123 (supplies).
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
