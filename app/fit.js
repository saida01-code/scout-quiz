"use client";
import { useEffect } from "react";

// إذا الشاشة ما وسعت كل شي (تلفون صغير، خط كبير، شريط المتصفح…)
// منصغّر الصفحة كلها شوي حتى تطلع كاملة بلا نزول وطلوع
export default function FitScreen() {
  useEffect(() => {
    let raf = 0;
    let maxH = 0;
    const fit = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = document.querySelector("main.screen");
        if (!el) return;
        const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
        maxH = Math.max(maxH, vh, window.innerHeight);
        if (vh < maxH * 0.8) return; // الكيبورد مفتوح: ما منلمس شي
        // الكيبورد سكّر: رجّع الصفحة لمحلها
        window.scrollTo(0, 0);
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
        const H = vh;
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
    const later = () => {
      setTimeout(fit, 100);
      setTimeout(fit, 400);
      setTimeout(fit, 800);
    };
    document.addEventListener("focusout", later);
    window.visualViewport?.addEventListener("scroll", later);
    window.addEventListener("orientationchange", () => {
      maxH = 0;
      later();
    });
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
