// components/RoleCards.jsx
import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "../styles/role-theme.css"; 
import { useI18n } from "../i18n/I18nContext";
export default function RoleCards() {
  const { t } = useI18n();
  const { user } = useAuth();
  const email = user?.email ? encodeURIComponent(user.email) : null;

  const cards = [
    { key: "admin",  title: t("panel.RoleCards.adminsTitle"),    desc: t("panel.RoleCards.adminsDesc") },
    { key: "guide",  title: t("panel.RoleCards.guidesTitle"),    desc: t("panel.RoleCards.guidesDesc") },
    { key: "client", title: t("panel.RoleCards.travelersTitle"), desc: t("panel.RoleCards.travelersDesc") },
  ];

  return (
    <section className="role-cards">
      {cards.map(c => (
        <article key={c.key} className={`role-card role-card--${c.key}`}>
          <h3>{c.title}</h3>
          <p>{c.desc}</p>
          <div className="bar" />
          {/* Si hay sesión y el rol coincide, muestra acceso al dashboard */}
          {user?.role === c.key && email && (
            <Link className="cta" to={`/main/${email}`}>{t("panel.RoleCards.openDashboard")}</Link>
          )}
        </article>
      ))}
    </section>
  );
}
