// frontend/src/layouts/MainLayout.jsx
import { useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate, Outlet, useParams, Link, useLocation, Navigate } from "react-router-dom";
import PromoBanner from "../components/PromoBanner";
import "../styles/role-theme.css";
import { useI18n } from "../i18n/I18nContext";
import LanguageSwitcher from "../components/LanguageSwitcher";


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
  const { t } = useI18n();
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
        <h1 className="text-h1 role-heading">{t("panel.MainLayout.outdaxius")}</h1>
        <div className="role-underline" />
        <span className="role-badge">{t("panel.roles")?.[role] || t("panel.roles.client")}</span>

        {role === "admin" && (
          <>
            <SideLink to={`/main/${email}/admin-home`}>{t("panel.MainLayout.adminHome")}</SideLink>
            <SideLink to={activitiesLink}>{t("panel.MainLayout.viewActivities")}</SideLink>
            <SideLink to={programsLink}>{t("panel.MainLayout.viewPrograms")}</SideLink>
            <SideLink to={schedulesLink}>{t("panel.MainLayout.viewSchedules")}</SideLink>
            <SideLink to={bookingsLink}>{t("panel.MainLayout.viewBookings")}</SideLink>
            <SideLink to={`/main/${email}/create-activity`}>{t("panel.MainLayout.createActivity")}</SideLink>
            <SideLink to={`/main/${email}/create-program`}>{t("panel.MainLayout.createProgram")}</SideLink>
            <SideLink to={`/main/${email}/create-schedule`}>{t("panel.MainLayout.createSchedule")}</SideLink>
            <SideLink to={`/main/${email}/users`}>{t("panel.MainLayout.manageUsers")}</SideLink>
            <SideLink to={`/main/${email}/reports`}>{t("panel.MainLayout.reports")}</SideLink>
            <SideLink to={`/main/${email}/refunds`}>{t("panel.MainLayout.refundQueue")}</SideLink>
          </>
        )}

        {role === "guide" && (
          <>
            <SideLink to={`/main/${email}/guide-home`}>{t("panel.MainLayout.guideHome")}</SideLink>
            <SideLink to={activitiesLink}>{t("panel.MainLayout.viewActivities")}</SideLink>
            <SideLink to={programsLink}>{t("panel.MainLayout.viewPrograms")}</SideLink>
            <SideLink to={`/main/${email}/create-activity`}>{t("panel.MainLayout.createActivity")}</SideLink>
            <SideLink to={`/main/${email}/create-program`}>{t("panel.MainLayout.createProgram")}</SideLink>
            <SideLink to={`/main/${email}/create-schedule`}>{t("panel.MainLayout.createSchedule")}</SideLink>
            <SideLink to={schedulesLink}>{t("panel.MainLayout.viewSchedules")}</SideLink>
            <SideLink to={bookingsLink}>{t("panel.MainLayout.viewBookings")}</SideLink>
            <SideLink to={`/main/${email}/profile`}>{t("panel.MainLayout.myProfile")}</SideLink>
            <SideLink to={`/main/${email}/users`}>{t("panel.MainLayout.manageUsers")}</SideLink>
            <SideLink to={`/main/${email}/companies`}>{t("panel.MainLayout.myCompanies")}</SideLink>
            <SideLink to={`/main/${email}/membership-requests`}>{t("panel.MainLayout.teamMembership")}</SideLink>
            <SideLink to={`/main/${email}/assignments`}>{t("panel.MainLayout.myAssignments")}</SideLink>
          </>
        )}

        {role === "client" && (
          <>
            <SideLink to={`/main/${email}`} end>{t("panel.MainLayout.home")}</SideLink>
            <SideLink to={activitiesLink}>{t("panel.MainLayout.searchActivities")}</SideLink>
            <SideLink to={programsLink}>{t("panel.MainLayout.searchPrograms")}</SideLink>
            <SideLink to={bookingsLink}>{t("panel.MainLayout.myBookings")}</SideLink>
            <SideLink to={`/main/${email}/trips`}>{t("panel.MainLayout.searchTrips")}</SideLink>
            <SideLink to={`/main/${email}/profile`}>{t("panel.MainLayout.myProfile")}</SideLink>
          </>
        )}

        <LanguageSwitcher className="mt-3 align-self-start" />

        <button
          type="button"
          onClick={() => { logout(); navigate("/"); }}
          className="btn sidebar-signout"
        >
          {t("panel.MainLayout.signOut")}
        </button>
      </aside>

      <main className="app-main" style={{ minWidth: 0 }}>
        <PromoBanner />
        <Outlet />
        
      </main>
    </div>
  );
}
