// src/app/dashboard/page.tsx
import { requireAuth } from "@/lib/auth-guard";
import { LogoutButton } from "@/components/LogoutButton";
import { CreateUserForm } from "@/components/CreateUserForm";
import { ROLE_LABELS, type UserRole } from "@/../types/index";

export const metadata = { title: "Dashboard — Auth Portal" };

const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  superadmin: [
    "Invite users",
    "Assign roles",
    "Manage all accounts",
    "View all data",
    "System settings",
    "Audit logs",
  ],
  admin: ["Manage users", "View all data", "Edit accounts", "Generate reports"],
  account: [
    "Manage own account",
    "View own data",
    "Edit profile",
    "Download reports",
  ],
  user: ["View own data", "Edit profile"],
};

const ALL_PERMISSIONS = [
  "Invite users",
  "Assign roles",
  "Manage all accounts",
  "View all data",
  "Edit accounts",
  "Manage own account",
  "Edit profile",
  "System settings",
  "Audit logs",
  "Generate reports",
  "Download reports",
];

export default async function DashboardPage() {
  const user = await requireAuth();
  const permissions = ROLE_PERMISSIONS[user.role];

  return (
    <div className="app">
      {/* ── Navbar ──────────────────────────────────────────────────────── */}
      <nav className="navbar">
        <div className="navbar-left">
          <div className="brand">
            <div className="brand-icon">🔐</div>
            <div className="brand-name">
              Auth Portal <span>/ dashboard</span>
            </div>
          </div>
        </div>

        <div className="navbar-right">
          <div className="nav-user">
            <span className="nav-user-name">{user.name}</span>
            <span className="nav-user-email">{user.email}</span>
          </div>
          <LogoutButton />
        </div>
      </nav>

      {/* ── Main content ────────────────────────────────────────────────── */}
      <main className="page">
        {/* Page header */}
        <div className="page-header">
          <h1 className="page-title">
            Welcome back, {user.name.split(" ")[0]}
          </h1>
          <div className="page-meta">
            <span>{user.email}</span>
            <span className="page-meta-sep">·</span>
            <span className={`role-badge ${user.role}`}>
              {ROLE_LABELS[user.role]}
            </span>
          </div>
        </div>

        {/* Account info cards */}
        <p className="section-label">Account Info</p>
        <div className="cards">
          <div className="card">
            <div className="card-label">Full name</div>
            <div className="card-value">{user.name}</div>
          </div>
          <div className="card">
            <div className="card-label">Email address</div>
            <div className="card-value">{user.email}</div>
          </div>
          <div className="card">
            <div className="card-label">Role</div>
            <div className="card-value">
              <span className={`role-badge ${user.role}`}>
                {ROLE_LABELS[user.role]}
              </span>
            </div>
          </div>
          <div className="card">
            <div className="card-label">User ID</div>
            <div className="card-value mono">{user.id}</div>
          </div>
        </div>

        {/* Permissions */}
        <p className="section-label">Your Permissions</p>
        <div className="permissions-grid">
          {ALL_PERMISSIONS.map((perm) => {
            const allowed = permissions.includes(perm);
            return (
              <div
                key={perm}
                className={`perm-item${allowed ? " allowed" : ""}`}
              >
                <span className="perm-dot" />
                {perm}
              </div>
            );
          })}
        </div>

        {/* Superadmin only: invite user panel */}
        {user.role === "superadmin" && (
          <>
            <div className="divider" />
            <div className="panel">
              <div className="panel-header">
                <h2 className="panel-title">Invite a new user</h2>
                <p className="panel-desc">
                  Create a new account and assign a role. The user will receive
                  an email with a temporary password and will be prompted to set
                  a permanent password on their first login.
                </p>
              </div>
              <CreateUserForm />
            </div>
          </>
        )}
      </main>
    </div>
  );
}
