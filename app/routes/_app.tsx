import { IconClock, IconLock, IconMenu2 } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { Link, Navigate, Outlet, useLocation } from "react-router";

import { ALL_NAV_ITEMS, Sidebar } from "@/components/app-shell/Sidebar";
import { Toasts } from "@/components/app-shell/Toasts";
import { AuthController } from "@/lib/auth-controller";
import { useAppStore } from "@/lib/nutrition-store";

export default function AppLayout() {
  const isLoggedIn = useAppStore((state) => state.isLoggedIn);
  const currentUser = useAppStore((state) => state.currentUser);
  const [ready, setReady] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sesiHabis, setSesiHabis] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setReady(true);
    const mq = window.matchMedia("(max-width: 1023px)");
    const sync = () => {
      setIsMobile(mq.matches);
      if (!mq.matches) setMobileOpen(false);
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => setMobileOpen(false), [location.pathname]);

  // Cek masa berlaku sesi setiap 10 detik. Jika sudah lewat 1 jam, tampilkan peringatan.
  useEffect(() => {
    if (!isLoggedIn) return;
    const cekSesi = () => {
      if (AuthController.isSessionExpired()) setSesiHabis(true);
    };
    cekSesi();
    const timer = window.setInterval(cekSesi, 10000);
    return () => window.clearInterval(timer);
  }, [isLoggedIn]);

  if (!ready) return null;
  if (!isLoggedIn) return <Navigate to={AuthController.redirectToLogin()} replace />;

  // Cek hak akses: apakah role user boleh membuka halaman ini?
  const halaman = ALL_NAV_ITEMS.find((item) => location.pathname.startsWith(item.to));
  const aksesDitolak = Boolean(halaman && currentUser && !halaman.roles.includes(currentUser.role));

  const kembaliKeLogin = () => {
    setSesiHabis(false);
    AuthController.endExpiredSession();
  };

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-[#0A0A0A]">
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed((value) => !value)}
        isMobile={isMobile}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      {isMobile ? (
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-black/10 bg-white px-4">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Buka menu"
            className="flex size-9 items-center justify-center rounded-lg hover:bg-black/5"
          >
            <IconMenu2 size={20} stroke={1.8} />
          </button>
          <span className="text-base font-bold text-[#0891B2]">Sistem Gizi</span>
        </header>
      ) : null}
      <main className={`min-h-screen transition-[padding] ${isMobile ? "pl-0" : collapsed ? "pl-[72px]" : "pl-64"}`}>
        <div className="mx-auto flex max-w-[1240px] flex-col gap-6 p-4 sm:p-6">
          {aksesDitolak && halaman && currentUser ? (
            <div className="mx-auto mt-16 w-full max-w-md rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-red-100">
                <IconLock size={28} className="text-[#D4183D]" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-[#D4183D]">Akses Ditolak</h2>
              <p className="mt-2 text-sm text-[#4B5563]">
                Anda login sebagai <b>{currentUser.role}</b>. Halaman <b>{halaman.label}</b> hanya
                untuk role: {halaman.roles.join(", ")}.
              </p>
              <Link
                to={AuthController.redirectDashboard(currentUser)}
                className="mt-6 inline-block rounded-xl bg-[#0891B2] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0E7490]"
              >
                Kembali ke halaman saya
              </Link>
            </div>
          ) : (
            <Outlet />
          )}
        </div>
      </main>
      <Toasts />

      {/* Peringatan sesi berakhir (1 jam setelah login) */}
      {sesiHabis ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-8 text-center shadow-xl">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-amber-100">
              <IconClock size={28} className="text-amber-600" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-[#0A0A0A]">Sesi Berakhir</h2>
            <p className="mt-2 text-sm text-[#4B5563]">Sesi login sudah lewat 1 jam. Silakan login kembali.</p>
            <button
              type="button"
              onClick={kembaliKeLogin}
              className="mt-6 w-full rounded-xl bg-[#0891B2] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0E7490]"
            >
              Login Kembali
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}