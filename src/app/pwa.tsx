"use client";

import { useEffect, useState } from "react";
import { Share, X } from "lucide-react";

/** Registers the service worker (production only) and, on iPhone Safari,
 *  shows a dismissible hint for installing NutriLens to the Home Screen. */
export default function PWA() {
  const [hint, setHint] = useState(false);

  useEffect(() => {
    if (
      process.env.NODE_ENV === "production" &&
      "serviceWorker" in navigator
    ) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const iOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (iOS && !standalone && localStorage.getItem("pwa-hint") !== "off")
      setHint(true);
  }, []);

  if (!hint) return null;

  return (
    <div className="installHint" role="status">
      <button
        aria-label="Dismiss install hint"
        onClick={() => {
          localStorage.setItem("pwa-hint", "off");
          setHint(false);
        }}
      >
        <X size={17} />
      </button>
      <span className="hintIcon">
        <Share size={21} />
      </span>
      <p>
        <strong>Install NutriLens</strong>
        <span>
          Tap <b>Share</b>, then <b>Add to Home Screen</b> — it opens full
          screen like an app.
        </span>
      </p>
    </div>
  );
}
