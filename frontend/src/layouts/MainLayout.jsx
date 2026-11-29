// frontend/src/layouts/MainLayout.jsx
import { useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate, Outlet, useParams, Link, useLocation, Navigate } from "react-router-dom";
import PromoBanner from "../components/PromoBanner";
import "../styles/role-theme.css";

const ROLE_LABELS = { admin: "Admin", guide: "Guide", client: "Traveler" };

// Sidebar entry, highlighted while its page is open. Matched by hand rather than with NavLink:
// the redirect above puts the email in the URL as %40 while these links carry a literal @, and
// NavLink treats the two as different paths. `end` keeps a home link from staying highlighted
// on every sub-page.
function SideLink({ to, end, children }) {
  const { pathname } = useLocation();
  const current = decodeURIComponent(pathname);
  const target = to.split("?")[0];
  const active = end ? current === target : current === target || current.startsWith(`${target}/`);
  return (
    <Link to={to} className={`role-link${active ? " active" : ""}`} aria-current={active ? "page" : undefined}>
      {children}
    </Link>
  );
}

export default function MainLayout() {
  const { logout, user, loading } = useAuth();
  const { email } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const role = user?.role;
  const isAdminOrGuide = role === "admin" || role === "guide";
  const paramEmail = decodeURIComponent(email || "");

  // 🔁 Los hooks siempre deben ejecutarse en todos los renders
  useEffect(() => {
    if (!user) return;

    // Corrige la URL si el email no coincide
    if (paramEmail !== user.email) {
      navigate(`/main/${encodeURIComponent(user.email)}`, { replace: true });
      return;
    }

    // Si está exactamente en /main/:email, redirige home por rol
    if (location.pathname === `/main/${email}`) {
      if (role === "admin") navigate(`/main/${email}/admin-home`, { replace: true });
      if (role === "guide") navigate(`/main/${email}/guide-home`, { replace: true });
      // users se quedan en /main/:email
    }
  }, [user, paramEmail, navigate, location.pathname, role, email]);

  // ✅ Los returns condicionales van después de los hooks
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;

  const activitiesLink = isAdminOrGuide ? `/main/${email}/activities?manage=1` : `/main/${email}/activities`;
  const programsLink   = isAdminOrGuide ? `/main/${email}/programs?manage=1`   : `/main/${email}/programs`;
  const schedulesLink  = isAdminOrGuide ? `/main/${email}/schedules?manage=1`  : `/main/${email}/schedules`;
  const bookingsLink   = `/main/${email}/bookings`;

  return (
    <div className={`app-shell role-${role || "client"}`}>
      <aside className="app-sidebar d-flex flex-column">
        <h1 className="text-h1 role-heading">Outdaxius</h1>
        <div className="role-underline" />
        <span className="role-badge">{ROLE_LABELS[role] || ROLE_LABELS.client}</span>

        {role === "admin" && (
          <>
            <SideLink to={`/main/${email}/admin-home`}>Admin Home</SideLink>
            <SideLink to={activitiesLink}>View Activities</SideLink>
            <SideLink to={programsLink}>View Programs</SideLink>
            <SideLink to={schedulesLink}>View Schedules</SideLink>
            <SideLink to={bookingsLink}>View Bookings</SideLink>
            <SideLink to={`/main/${email}/create-activity`}>Create Activity</SideLink>
            <SideLink to={`/main/${email}/create-program`}>Create Program</SideLink>
            <SideLink to={`/main/${email}/create-schedule`}>Create Schedule</SideLink>
            <SideLink to={`/main/${email}/users`}>Manage Users</SideLink>
            <SideLink to={`/main/${email}/reports`}>Reports</SideLink>
            <SideLink to={`/main/${email}/refunds`}>Refund Queue</SideLink>
          </>
        )}

        {role === "guide" && (
          <>
            <SideLink to={`/main/${email}/guide-home`}>Guide Home</SideLink>
            <SideLink to={activitiesLink}>View Activities</SideLink>
            <SideLink to={programsLink}>View Programs</SideLink>
            <SideLink to={`/main/${email}/create-activity`}>Create Activity</SideLink>
            <SideLink to={`/main/${email}/create-program`}>Create Program</SideLink>
            <SideLink to={`/main/${email}/create-schedule`}>Create Schedule</SideLink>
            <SideLink to={schedulesLink}>View Schedules</SideLink>
            <SideLink to={bookingsLink}>View Bookings</SideLink>
            <SideLink to={`/main/${email}/profile`}>My Profile</SideLink>
            <SideLink to={`/main/${email}/users`}>Manage Users</SideLink>
            <SideLink to={`/main/${email}/companies`}>My Companies</SideLink>
            <SideLink to={`/main/${email}/membership-requests`}>Team Membership</SideLink>
            <SideLink to={`/main/${email}/assignments`}>My Assignments</SideLink>
          </>
        )}

        {role === "client" && (
          <>
            <SideLink to={`/main/${email}`} end>Home</SideLink>
            <SideLink to={activitiesLink}>Search Activities</SideLink>
            <SideLink to={programsLink}>Search Programs</SideLink>
            <SideLink to={bookingsLink}>My Bookings</SideLink>
            <SideLink to={`/main/${email}/trips`}>Search Trips</SideLink>
            <SideLink to={`/main/${email}/profile`}>My Profile</SideLink>
          </>
        )}

        <button
          type="button"
          onClick={() => { logout(); navigate("/"); }}
          className="btn sidebar-signout"
        >
          Sign Out
        </button>
      </aside>

      <main className="app-main" style={{ minWidth: 0 }}>
        <PromoBanner />
        <Outlet />
        
      </main>
    </div>
  );
}
