/*
 * tour.js - a very short "new app" walkthrough: a spotlight on one control and a speech bubble next to it.
 *   new Tour(key, steps).start()     steps: [{el: selector or () => element, title, text}]
 * Shown once per browser (localStorage, best effort); "Next", "Back", "Skip tips", Esc, and arrow keys work.
 * Steps whose element is missing or hidden are skipped, so the tour never points at nothing.
 */
class Tour {
    constructor(key, steps) {
        this.key = key; this.steps = steps; this.i = 0;
        this.reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }
    static done(key) { try { return localStorage.getItem("tour-" + key) === "1"; } catch (e) { return false; } }
    static mark(key) { try { localStorage.setItem("tour-" + key, "1"); } catch (e) { /* fine */ } }
    find(s) {
        const el = typeof s.el === "function" ? s.el() : document.querySelector(s.el);
        if (!el) return null;
        const r = el.getBoundingClientRect(), cs = getComputedStyle(el);   // fixed elements have no offsetParent, so check the box itself
        return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" ? el : null;
    }
    start() {
        this.live = this.steps.filter(s => this.find(s));
        if (!this.live.length || this.open) return;
        this.open = true;
        this.back = document.activeElement;
        this.shade = document.createElement("div");
        this.shade.className = "tour-spot";
        this.box = document.createElement("div");
        this.box.className = "tour-bubble";
        this.box.setAttribute("role", "dialog");
        this.box.setAttribute("aria-modal", "true");
        this.box.setAttribute("aria-labelledby", "tour-h");
        document.body.append(this.shade, this.box);
        this.onKey = e => {
            if (e.key === "Escape") { e.preventDefault(); this.end(); }
            else if (e.key === "ArrowRight") { e.preventDefault(); this.go(this.i + 1); }
            else if (e.key === "ArrowLeft") { e.preventDefault(); this.go(this.i - 1); }
            else if (e.key === "Tab") {                                       // keep focus inside the bubble
                const f = Array.from(this.box.querySelectorAll("button")); const k = f.indexOf(document.activeElement);
                e.preventDefault(); f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
            }
        };
        this.onMove = () => this.place();
        document.addEventListener("keydown", this.onKey, true);
        window.addEventListener("resize", this.onMove);
        window.addEventListener("scroll", this.onMove, {passive: true});
        this.shade.addEventListener("click", () => this.end());
        this.go(0);
    }
    go(i) {
        if (i >= this.live.length) return this.end();
        if (i < 0) return;
        this.i = i;
        const s = this.live[i], el = this.find(s);
        if (!el) return this.go(i + 1);
        this.el = el;
        el.scrollIntoView({block: "center", behavior: this.reduce ? "auto" : "smooth"});
        const last = i === this.live.length - 1;
        this.box.innerHTML = `<p class="tour-step">${i + 1} of ${this.live.length}</p>
            <h3 id="tour-h">${s.title}</h3><p class="tour-text">${s.text}</p>
            <div class="tour-actions"><button type="button" class="tour-skip">${last ? "Close" : "Skip tips"}</button>
              <span class="tour-dots" aria-hidden="true">${this.live.map((_, k) => `<i class="${k === i ? "is-on" : ""}"></i>`).join("")}</span>
              ${i > 0 ? `<button type="button" class="tour-back">Back</button>` : ""}
              <button type="button" class="tour-next">${last ? "Got it" : "Next →"}</button></div>`;
        this.box.querySelector(".tour-skip").addEventListener("click", () => this.end());
        this.box.querySelector(".tour-back")?.addEventListener("click", () => this.go(this.i - 1));
        this.box.querySelector(".tour-next").addEventListener("click", () => this.go(this.i + 1));
        this.place();
        setTimeout(() => this.place(), this.reduce ? 0 : 380);                // after the smooth scroll settles
        this.box.querySelector(".tour-next").focus({preventScroll: true});
    }
    place() {
        if (!this.el) return;
        const r = this.el.getBoundingClientRect(), pad = 8;
        Object.assign(this.shade.style, {left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + 2 * pad}px`, height: `${r.height + 2 * pad}px`});
        const bw = Math.min(340, innerWidth - 24), bh = this.box.offsetHeight || 170;
        const below = r.bottom + pad + 14 + bh < innerHeight || r.top < bh + 30;
        const top = below ? r.bottom + pad + 14 : r.top - pad - 14 - bh;
        const left = Math.max(12, Math.min(innerWidth - bw - 12, r.left + r.width / 2 - bw / 2));
        Object.assign(this.box.style, {width: `${bw}px`, left: `${left}px`, top: `${Math.max(12, Math.min(innerHeight - bh - 12, top))}px`});
        this.box.classList.toggle("is-below", below);
        this.box.style.setProperty("--arrow-x", `${Math.max(18, Math.min(bw - 18, r.left + r.width / 2 - left))}px`);
    }
    end() {
        Tour.mark(this.key);
        this.open = false;
        document.removeEventListener("keydown", this.onKey, true);
        window.removeEventListener("resize", this.onMove);
        window.removeEventListener("scroll", this.onMove);
        this.shade?.remove(); this.box?.remove();
        this.back?.focus?.({preventScroll: true});
    }
}
