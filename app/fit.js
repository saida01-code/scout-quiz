"use client";
import { useEffect } from "react";

// إذا الشاشة ما وسعت كل شي (تلفون صغير، خط كبير، شريط المتصفح…)
// منصغّر الصفحة كلها شوي حتى تطلع كاملة بلا نزول وطلوع
export default function FitScreen() {
  useEffect(() => {
    let raf = 0;
    const fit = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = document.querySelector("main.screen");
        if (!el) return;
        const a = document.activeElement;
        if (a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA")) return; // الكيبورد مفتوح
        const H = window.visualViewport ? window.visualViewport.height : window.innerHeight;
        el.style.zoom = "1";
        el.style.height = H + "px";
        const need = el.scrollHeight;
        if (need > H + 1) {
          const z = Math.max(0.6, H / need);
          el.style.zoom = String(z);
          el.style.height = H / z + "px";
          // مرة تانية بعد التصغير، لأن الصفحة بتترتّب من جديد
          const need2 = el.scrollHeight;
          if (need2 > H / z + 1) {
            const z2 = Math.max(0.55, z * ((H / z) / need2));
            el.style.zoom = String(z2);
            el.style.height = H / z2 + "px";
          }
        }
      });
    };
    const mo = new MutationObserver(fit);
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    window.addEventListener("resize", fit);
    window.visualViewport?.addEventListener("resize", fit);
    document.addEventListener("focusout", () => setTimeout(fit, 300));
    document.fonts?.ready.then(fit);
    fit();
    return () => {
      mo.disconnect();
      window.removeEventListener("resize", fit);
      window.visualViewport?.removeEventListener("resize", fit);
    };
  }, []);
  return null;
}
