"use client";

import { useEffect, useState } from "react";
import { Wifi, WifiOff } from "lucide-react";

/** Bağlantı kopunca altta durur, geri gelince üç saniye sonra kaybolur. */
export function OfflineIndicator() {
  const [state, setState] = useState<"online" | "offline" | "back">("online");

  useEffect(() => {
    let timer = 0;
    if (!navigator.onLine) setState("offline");
    const on = () => { setState("back"); timer = window.setTimeout(() => setState("online"), 3000); };
    const off = () => { window.clearTimeout(timer); setState("offline"); };
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => { window.clearTimeout(timer); window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);

  if (state === "online") return null;
  return (
    <div className="toasts" data-top="">
      <div className="toast" data-type={state === "back" ? "success" : "warning"} role="alert">
        {state === "back" ? <Wifi size={17} aria-hidden="true" /> : <WifiOff size={17} aria-hidden="true" />}
        <span>{state === "back" ? "Bağlantı yeniden kuruldu." : "Çevrimdışısın. Kayıtlar bu cihazda tutuluyor."}</span>
      </div>
    </div>
  );
}
