"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, QrCode, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { usePathname } from "next/navigation";
import { footerContent } from "@/content/footer";
import type { Locale } from "@/lib/i18n";
import { reveal } from "@/lib/motion";

type QrNavButtonProps = { locale: Locale };

// The nav control from the Show QR Code button: a mint pill that opens the QR for the
// page you are on right now. The code is redrawn whenever the route changes.
export function QrNavButton({ locale }: QrNavButtonProps) {
  const copy = footerContent[locale].qr;
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const [drawFailed, setDrawFailed] = useState(false);
  const closeTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const nextUrl = window.location.href;
    setUrl(nextUrl);
    setCopied(false);
    setFailed(false);
    setDrawFailed(false);
    let cancel = false;
    const navy = getComputedStyle(document.documentElement).getPropertyValue("--color-navy").trim();
    void import("qrcode")
      .then((QR) => {
        if (cancel) return;
        const draw = QR.toCanvas;
        return draw(canvas, nextUrl, {
          width: 200,
          margin: 1,
          errorCorrectionLevel: "M",
          // The library needs a colour string. Read the brand token, then fall back to navy.
          color: { dark: navy || "#16324F", light: "#ffffff" },
        });
      })
      .catch(() => {
        if (!cancel) setDrawFailed(true);
      });
    return () => {
      cancel = true;
    };
  }, [open, pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const copyLink = async () => {
    const nextUrl = window.location.href;
    setUrl(nextUrl);
    const markCopied = () => {
      setFailed(false);
      setCopied(true);
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
      closeTimer.current = window.setTimeout(() => {
        setCopied(false);
        setOpen(false);
      }, 1200);
    };
    try {
      await navigator.clipboard.writeText(nextUrl);
      markCopied();
      return;
    } catch {
      // Some browsers block the clipboard API. Fall back to a selected field.
    }
    const field = document.createElement("textarea");
    field.value = nextUrl;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.left = "-9999px";
    document.body.appendChild(field);
    field.select();
    const copiedByCommand = document.execCommand("copy");
    field.remove();
    if (copiedByCommand) markCopied();
    else setFailed(true);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
        className="rounded-full bg-mint p-1"
      >
        <span className="flex h-11 items-center gap-2 rounded-full bg-white px-3 text-navy shadow-button-soft">
          <QrCode aria-hidden size={22} strokeWidth={2} />
          <span className="text-base font-semibold max-sm:sr-only">{copy.show}</span>
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={panelId}
            role="region"
            aria-label={copy.show}
            initial={reduce ? false : { opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? undefined : { opacity: 0, y: 8, scale: 0.96 }}
            transition={reveal.transition}
            className="absolute right-0 z-50 mt-2 w-[min(18.5rem,calc(100vw-2.5rem))] origin-top-right rounded-3xl bg-mint p-1.5 shadow-panel"
          >
            <div className="rounded-2xl bg-white p-3">
              <canvas ref={canvasRef} width={200} height={200} className="mx-auto h-auto w-full rounded-xl" />
              <p className="mt-2 text-center text-sm font-medium text-navy">{copy.caption}</p>
              <p className="mt-1 text-center text-sm break-words text-slate">{url}</p>
              {drawFailed && <p className="mt-2 text-center text-sm text-danger">{copy.drawFailed}</p>}
            </div>
            <div className="mt-1.5 flex gap-1.5">
              <button
                type="button"
                onClick={() => void copyLink()}
                className="btn btn-soft min-h-11 flex-1 gap-2 rounded-full px-3 text-base"
              >
                {copied && <Check aria-hidden size={18} />}
                {copied ? copy.copied : copy.copy}
              </button>
              <button type="button" onClick={() => setOpen(false)} aria-label={copy.close} className="btn btn-soft size-11 shrink-0 rounded-full">
                <X aria-hidden size={20} />
              </button>
            </div>
            <p aria-live="polite" className="sr-only">
              {copied ? copy.copied : failed ? copy.failed : ""}
            </p>
            {failed && <p className="px-2 pt-2 text-center text-sm text-danger">{copy.failed}</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
