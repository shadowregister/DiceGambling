import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { adminEnabled, clearAdminSession, isAdmin, setAdminSession } from "@/lib/server/adminAuth";

async function loginAction(formData: FormData) {
  "use server";
  const token = String(formData.get("token") ?? "");
  await setAdminSession(token);
}

async function logoutAction() {
  "use server";
  await clearAdminSession();
}

export default async function AdminPage() {
  const enabled = adminEnabled();
  const authed = await isAdmin();

  return (
    <div className="min-h-screen bg-casino px-6 py-10 text-white">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <header className="rounded-3xl border border-white/10 bg-black/40 p-6">
          <div className="text-xs uppercase tracking-[0.35em] text-white/50">Admin Console</div>
          <h1 className="mt-2 font-title text-3xl">Strategy Control Room</h1>
          <p className="mt-2 text-sm text-white/60">
            Use the Markov analyzer to validate house edge and strategy balance. Admin access is protected
            by the ADMIN_TOKEN environment variable.
          </p>
        </header>

        {!enabled && (
          <div className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-5 text-sm text-amber-100">
            ADMIN_TOKEN is not set. Add it to your environment to enable admin login.
          </div>
        )}

        {enabled && !authed && (
          <form action={loginAction} className="rounded-2xl border border-white/10 bg-black/30 p-6">
            <label className="text-xs uppercase tracking-[0.35em] text-white/60">Admin Token</label>
            <input
              name="token"
              type="password"
              className="mt-3 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white"
            />
            <button
              type="submit"
              className="mt-4 rounded-full bg-amber-400 px-5 py-2 text-xs uppercase tracking-[0.3em] text-black"
            >
              Unlock
            </button>
            <div className="mt-3 text-xs text-white/50">
              If the token is invalid, this page will remain locked.
            </div>
          </form>
        )}

        {enabled && authed && (
          <>
            <form action={logoutAction}>
              <button
                type="submit"
                className="rounded-full border border-white/20 px-4 py-2 text-xs uppercase tracking-[0.3em] text-white"
              >
                Logout
              </button>
            </form>
            <AdminDashboard />
          </>
        )}
      </div>
    </div>
  );
}
