// frontend/src/layouts/PublicLayout.jsx
import PublicHeader from "../components/PublicHeader";
import PromoBanner from "../components/PromoBanner";

export default function PublicLayout({ children }) {
  return (
    <div className="min-vh-100 d-flex flex-column bg-surface-snow">
      <PublicHeader />
      <PromoBanner />
      <main className="flex-grow-1">{children}</main>
    </div>
  );
}
