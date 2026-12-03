"use client";

import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { ScrollEffects } from "@/components/scroll-effects";

const links = [
  { label: "Impact", href: "#impact" },
  { label: "Domains", href: "#domains" },
  { label: "Arsenal", href: "#arsenal" },
  { label: "Showcase", href: "#showcase" },
  { label: "Experience", href: "#experience" },
  { label: "Approach", href: "#approach" },
  { label: "My Works", href: "/works" },
];

export function Navigation({ worksPage = false }: { worksPage?: boolean }) {
  const [activeSection, setActiveSection] = useState("top");
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const current = (href: string) => worksPage
    ? (href === "/works" ? "page" : undefined)
    : (href === "#" + activeSection ? "location" : undefined);
  const destination = (href: string) => worksPage && href.startsWith("#") ? "/" + href : href;

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 881px)");

    function closeOnOutsidePress(event: PointerEvent) {
      if (event.target instanceof Node && !header.current?.contains(event.target)) setOpen(false);
    }

    function closeOnDesktop() {
      if (desktop.matches) setOpen(false);
    }

    document.addEventListener("pointerdown", closeOnOutsidePress);
    desktop.addEventListener("change", closeOnDesktop);
    closeOnDesktop();
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePress);
      desktop.removeEventListener("change", closeOnDesktop);
    };
  }, [open]);

  return (
    <>
      {!worksPage && <ScrollEffects onSectionChange={setActiveSection} />}
      <header className="site-header" ref={header} onKeyDown={event => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          toggle.current?.focus();
        }
      }}>
        <div className="header-inner section-shell">
          <a className="brand" href={destination("#top")} aria-current={current("#top")} aria-label="Kushagra Pandey home" onClick={() => setOpen(false)}>
            <span className="brand-mark" aria-hidden="true">KP</span>
            <span>Kushagra Pandey</span>
          </a>
          <nav className="desktop-nav" aria-label="Main navigation">
            {links.map(link => <a key={link.href} href={destination(link.href)} aria-current={current(link.href)}>{link.label}</a>)}
          </nav>
          <a className="nav-contact button button-quiet" href={destination("#contact")} aria-current={current("#contact")}>Let’s talk</a>
          <button
            ref={toggle}
            className="menu-toggle"
            type="button"
            onClick={() => setOpen(value => !value)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-nav"
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
          <nav className="mobile-nav" id="mobile-nav" aria-label="Mobile navigation" hidden={!open}>
            {links.map(link => <a key={link.href} href={destination(link.href)} aria-current={current(link.href)} onClick={() => setOpen(false)}>{link.label}</a>)}
            <a href={destination("#contact")} aria-current={current("#contact")} onClick={() => setOpen(false)}>Contact</a>
          </nav>
        </div>
      </header>
    </>
  );
}
