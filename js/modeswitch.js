/*
 * modeswitch.js - the big two-way switch in the top corner: "Read their story" ⇄ "Make your own".
 * It works like a dark-mode toggle: the knob slides, the colour floods out from the switch, and the other page opens in
 * its own colours (the make-your-own page uses the site's dark theme). Used by index.html and your-story.html.
 *   modeSwitch("read" | "make")
 *   goMake(fromEl) / goRead(fromEl)   the same transition, for other buttons (e.g. the end-of-book pop-up)
 */
const MS_PAGES = {read: {href: "index.html", label: "Read their story", icon: "📖", bg: "#f5ede1"},
                  make: {href: "your-story.html", label: "Make your own", icon: "✎", bg: "#241417"}};

function msTransition(to, fromEl) {
    const page = MS_PAGES[to];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    try { sessionStorage.setItem("ms-arrive", to); } catch (e) { /* fine without it */ }
    if (reduce) { location.href = page.href; return; }
    const r = (fromEl || document.body).getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const veil = document.createElement("div");
    veil.className = "ms-veil";
    veil.style.background = page.bg;
    veil.style.clipPath = `circle(0px at ${x}px ${y}px)`;
    document.body.appendChild(veil);
    requestAnimationFrame(() => requestAnimationFrame(() => { veil.style.clipPath = `circle(${far}px at ${x}px ${y}px)`; }));
    setTimeout(() => { location.href = page.href; }, 520);
}
const goMake = el => msTransition("make", el);
const goRead = el => msTransition("read", el);

function modeSwitch(current) {
    const other = current === "read" ? "make" : "read";
    const wrap = document.createElement("div");
    wrap.className = `ms-switch is-${current}`;
    wrap.setAttribute("role", "group");
    wrap.setAttribute("aria-label", "Switch between reading the story and making your own");
    wrap.innerHTML = `<span class="ms-knob" aria-hidden="true"></span>` + ["read", "make"].map(k => `
        <button type="button" class="ms-opt ms-${k}" aria-pressed="${k === current}">
          <span class="ms-icon" aria-hidden="true">${MS_PAGES[k].icon}</span><span>${MS_PAGES[k].label}</span></button>`).join("");
    document.body.appendChild(wrap);
    wrap.querySelector(`.ms-${other}`).addEventListener("click", e => {
        wrap.classList.remove(`is-${current}`); wrap.classList.add(`is-${other}`);           // the knob slides first
        wrap.querySelectorAll(".ms-opt").forEach(b => b.setAttribute("aria-pressed", b.classList.contains(`ms-${other}`)));
        setTimeout(() => msTransition(other, e.currentTarget), 160);
    });
    // arriving through the switch: the new colours settle in from full cover
    let arrived = null;
    try { arrived = sessionStorage.getItem("ms-arrive"); sessionStorage.removeItem("ms-arrive"); } catch (e) { /* ignore */ }
    if (arrived === current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const veil = document.createElement("div");
        veil.className = "ms-veil is-arrive";
        veil.style.background = MS_PAGES[current].bg;
        document.body.appendChild(veil);
        requestAnimationFrame(() => requestAnimationFrame(() => veil.classList.add("is-gone")));
        setTimeout(() => veil.remove(), 700);
    }
    return wrap;
}
