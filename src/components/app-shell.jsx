"use client";

import {
  ArrowRightFromSquare,
  Bars,
  CircleQuestion,
  Lock,
  Magnifier,
  Xmark,
} from "@gravity-ui/icons";
import {
  Avatar,
  Button,
  Chip,
  Kbd,
  Modal,
  Separator,
  Surface,
} from "@heroui/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAppStore } from "../app/zustand";
import { ThemeToggle } from "./theme-toggle";

function getInitials(name) {
  if (!name) return "CK";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function AppShell({
  children,
  navSections = [],
  infoCard = null,
  fallbackUser = { full_name: "Pengguna", subtitle: "Cakrawala E-PKL" },
}) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAppStore((state) => state.user);
  const fetchMe = useAppStore((state) => state.fetchMe);
  const logout = useAppStore((state) => state.logout);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (!user) {
      fetchMe();
    }
  }, [user, fetchMe]);

  useEffect(() => {
    function onKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const allItems = navSections.flatMap((section) => section.items);
  const filteredItems = allItems.filter((item) =>
    item.label.toLowerCase().includes(searchQuery.trim().toLowerCase()),
  );

  const displayName = user?.full_name || fallbackUser.full_name;
  const displaySubtitle = user
    ? user.role === "teacher"
      ? "Teacher · Admin"
      : `Siswa${user.class_name ? ` · ${user.class_name}` : ""}`
    : fallbackUser.subtitle;

  async function handleLogout() {
    await logout();
    router.push("/login");
    router.refresh();
  }

  function SidebarBody({ onNavigate }) {
    return (
      <div className="flex flex-col h-full justify-between p-4 gap-4">
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2 px-1">
            <Link
              href={navSections[0]?.items[0]?.href || "/"}
              onClick={onNavigate}
              className="flex items-center gap-2.5"
            >
              <div className="size-8 rounded-lg bg-accent text-accent-foreground flex items-center justify-center font-semibold text-sm shrink-0">
                C
              </div>
              <div className="flex flex-col leading-tight">
                <span className="font-semibold text-sm tracking-tight">
                  Cakrawala
                </span>
                <span className="text-[11px] text-muted">E-PKL · SMK</span>
              </div>
            </Link>
            <ThemeToggle />
          </div>

          <Button
            variant="outline"
            size="sm"
            fullWidth
            onPress={() => {
              onNavigate?.();
              setSearchOpen(true);
            }}
            className="justify-between text-muted font-normal px-2.5"
          >
            <span className="flex items-center gap-2 text-xs">
              <Magnifier className="size-3.5" />
              Cari halaman…
            </span>
            <Kbd>
              <Kbd.Abbr keyValue="command" />
              <Kbd.Content>K</Kbd.Content>
            </Kbd>
          </Button>

          <nav className="flex flex-col gap-4" aria-label="Navigasi utama">
            {navSections.map((section) => (
              <div key={section.title} className="flex flex-col gap-1">
                <span className="px-2.5 text-[11px] font-medium text-muted">
                  {section.title}
                </span>
                <div className="flex flex-col gap-0.5">
                  {section.items.map((item) => {
                    const isActive = item.exact
                      ? pathname === item.href
                      : pathname === item.href ||
                        pathname.startsWith(`${item.href}/`);
                    const Icon = item.icon;

                    if (item.locked) {
                      return (
                        <div
                          key={item.href}
                          className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-sm text-muted opacity-60 cursor-not-allowed"
                        >
                          <span className="flex items-center gap-2.5">
                            {Icon ? <Icon className="size-4 shrink-0" /> : null}
                            <span>{item.label}</span>
                          </span>
                          <Chip size="sm" variant="soft">
                            <Lock className="size-3" />
                            <Chip.Label>Terkunci</Chip.Label>
                          </Chip>
                        </div>
                      );
                    }

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={onNavigate}
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-sm transition-colors ${
                          isActive
                            ? "bg-accent-soft text-accent-soft-foreground font-medium"
                            : "text-foreground hover:bg-surface-secondary"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          {Icon ? <Icon className="size-4 shrink-0" /> : null}
                          <span>{item.label}</span>
                        </span>
                        {item.badge ? (
                          <Chip size="sm" variant="soft" color="accent">
                            <Chip.Label>{item.badge}</Chip.Label>
                          </Chip>
                        ) : null}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        <div className="flex flex-col gap-3">
          {infoCard ? (
            <Surface
              variant="secondary"
              className="p-3 rounded-xl border border-border flex flex-col gap-1"
            >
              <span className="text-xs font-medium">{infoCard.title}</span>
              <span className="text-[11px] text-muted">
                {infoCard.subtitle}
              </span>
              {infoCard.caption ? (
                <span className="text-[11px] text-accent font-medium mt-0.5">
                  {infoCard.caption}
                </span>
              ) : null}
            </Surface>
          ) : null}

          <div className="flex items-center gap-2 px-2 py-1 text-xs text-muted">
            <CircleQuestion className="size-3.5 shrink-0" />
            <span>Pusat Bantuan</span>
          </div>

          <Separator />

          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar size="sm" color="accent">
                <Avatar.Fallback>{getInitials(displayName)}</Avatar.Fallback>
              </Avatar>
              <div className="flex flex-col min-w-0 leading-tight">
                <span className="text-xs font-medium truncate">
                  {displayName}
                </span>
                <span className="text-[11px] text-muted truncate">
                  {displaySubtitle}
                </span>
              </div>
            </div>
            <Button
              isIconOnly
              size="sm"
              variant="ghost"
              aria-label="Keluar"
              onPress={handleLogout}
            >
              <ArrowRightFromSquare className="size-4 text-muted" />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:shrink-0 border-r border-separator bg-surface sticky top-0 h-screen overflow-y-auto">
        <SidebarBody />
      </aside>

      {/* Mobile Topbar */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 border-b border-separator bg-surface">
        <div className="flex items-center gap-2.5">
          <Button
            isIconOnly
            size="sm"
            variant="ghost"
            aria-label="Buka menu"
            onPress={() => setMobileOpen(true)}
          >
            <Bars className="size-5" />
          </Button>
          <span className="font-semibold text-sm">Cakrawala</span>
        </div>
        <ThemeToggle />
      </header>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-backdrop"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-surface border-r border-separator overflow-y-auto">
            <div className="flex justify-end px-3 pt-3 md:hidden">
              <Button
                isIconOnly
                size="sm"
                variant="ghost"
                aria-label="Tutup menu"
                onPress={() => setMobileOpen(false)}
              >
                <Xmark className="size-4" />
              </Button>
            </div>
            <SidebarBody onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      ) : null}

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
        {children}
      </main>

      {/* Quick Search Modal (Ctrl+K) */}
      <Modal isOpen={searchOpen} onOpenChange={setSearchOpen}>
        <Modal.Backdrop>
          <Modal.Container placement="top" size="md">
            <Modal.Dialog>
              <Modal.Header>
                <Modal.Heading>Cari Halaman</Modal.Heading>
                <Modal.CloseTrigger />
              </Modal.Header>
              <Modal.Body className="flex flex-col gap-3 pb-4">
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Ketik nama halaman…"
                  className="w-full px-3 py-2 rounded-xl border border-border bg-field text-field-foreground text-sm outline-none focus:ring-2 focus:ring-accent"
                />
                <div className="flex flex-col gap-1 max-h-64 overflow-y-auto">
                  {filteredItems.length === 0 ? (
                    <p className="text-xs text-muted py-4 text-center">
                      Halaman tidak ditemukan.
                    </p>
                  ) : (
                    filteredItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.href}
                          type="button"
                          disabled={item.locked}
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchQuery("");
                            router.push(item.href);
                          }}
                          className="flex items-center justify-between px-3 py-2 rounded-lg text-sm text-left hover:bg-surface-secondary disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <span className="flex items-center gap-2.5">
                            {Icon ? (
                              <Icon className="size-4 text-muted" />
                            ) : null}
                            <span>{item.label}</span>
                          </span>
                          <span className="text-xs text-muted">
                            {item.href}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </Modal.Body>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
    </div>
  );
}
