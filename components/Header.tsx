"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { SITE } from "@/lib/site";
import Modal from "./Modal";
import ThemeSwitch from "./ThemeSwitch";

export default function Header({ theme }: { theme?: "light" | "dark" }) {
  const [open, setOpen] = useState(false);
  const links = (
    <>
      <Link href="/#history" onClick={() => setOpen(false)}>History</Link>
      <Link href="/about" onClick={() => setOpen(false)}>About</Link>
      <a href={SITE.portfolio} target="_blank" rel="noopener noreferrer">Portfolio ↗</a>
    </>
  );
  return (
    <header className="panel topbar">
      <Link href="/" className="brand" aria-label={`${SITE.name} home`}>
        <Image src="/assets/icon.webp" alt="" width={40} height={40} />
        <span>{SITE.name}</span>
      </Link>
      <nav className="topnav" aria-label="Main">{links}</nav>
      <ThemeSwitch initial={theme} />
      <button type="button" className="btn small menu-btn" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}>☰</button>
      {open && <Modal drawer title="Menu" onClose={() => setOpen(false)}><nav className="drawer-links">{links}</nav></Modal>}
    </header>
  );
}
