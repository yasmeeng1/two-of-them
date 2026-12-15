/*
 * yourstory.js - "Make your own story": a story about two people from any survey-like CSV.
 *
 * 1. Read a CSV/TSV in the browser (FileReader; nothing is sent anywhere). Each row = one person, each column = a question.
 * 2. Guess the setup: a grouping column (country, class...), a weight column, a gender column, and the questions:
 *    columns with 2-12 different answers. Columns with many different values (IDs, free text, exact numbers) are skipped.
 * 3. Draw two people at random (weighted, when there is a weight column; from the same group if asked; one of each gender
 *    when there is a gender column with at least two values). Invented names, illustrated portraits.
 * 4. Tell the story: one chapter per question. Each opens with the two people's own answers, then shows how everyone in
 *    their group answered: one row of ten figures per answer (each figure ~10%), with the pair's answers marked.
 *    The last chapter is their journey: one road per person, how common each of their answers was, and how typical they were.
 * Shares are weighted, of people who answered; blanks and NA / don't know / refused are left out, never counted as an answer.
 */
const YS_MISSING = /^(|na|n\/a|nan|null|none|-|\.|missing|don'?t know|dk|refused|no answer|prefer not to say)$/i;
const YS_NAMES = {        // everyday first names from many places; invented, never from the data
    she: ["Maya", "Emma", "Priya", "Sofia", "Grace", "Lucia", "Hana", "Chloe", "Ava", "Mei", "Zoe", "Nina", "Clara", "Isla"],
    he: ["Leo", "Sam", "Diego", "Noah", "Ethan", "Kenji", "Lucas", "Ben", "Mateo", "Owen", "Jonah", "Theo", "Felix", "Arjun"],
    they: ["Alex", "Jordan", "Riley", "Casey", "Quinn", "Robin", "Sky", "Rowan", "Avery", "Jamie"]
};
const YS_MAX_ROWS = 50000, YS_MAX_Q = 12;

const ys = {rows: [], cols: [], file: "", cfg: {}, pair: null, ch: 0, chapters: []};
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const isMissing = v => v == null || YS_MISSING.test(String(v).trim());
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- 1. reading the file ----------
function load(text, name) {
    const first = text.split(/\r?\n/, 1)[0] || "";
    const parse = first.split("\t").length > first.split(",").length ? d3.tsvParse : d3.csvParse;
    let rows;
    try { rows = parse(text.replace(/^﻿/, "")); } catch (e) { return status("ys-file-status", "Could not read that file as a table. Is it a CSV with a header row?", true); }
    if (!rows.length || rows.columns.length < 2) return status("ys-file-status", "That file needs a header row and at least two columns.", true);
    if (rows.length > YS_MAX_ROWS) rows = rows.slice(0, YS_MAX_ROWS);
    ys.rows = rows; ys.cols = rows.columns; ys.file = name;
    status("ys-file-status", `Read ${rows.length.toLocaleString("en-US")} rows and ${ys.cols.length} columns from ${esc(name)}.`);
    setup();
}
function status(id, msg, bad) { const el = $(id); el.innerHTML = msg; el.classList.toggle("is-bad", !!bad); }

$("ys-file").addEventListener("change", e => {
    const f = e.target.files[0];
    if (!f) return;
    if (f.size > 15e6) return status("ys-file-status", "That file is over 15 MB. Try a smaller export.", true);
    const r = new FileReader();
    r.onload = () => load(r.result, f.name);
    r.readAsText(f);
});
const drop = $("ys-drop");
["dragenter", "dragover"].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add("is-over"); }));
["dragleave", "drop"].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove("is-over"); }));
drop.addEventListener("drop", e => {
    const f = e.dataTransfer.files[0];
    if (f) { const r = new FileReader(); r.onload = () => load(r.result, f.name); r.readAsText(f); }
});
$("ys-example").addEventListener("click", () => load(EXAMPLE_SURVEY_CSV, "the Arab Barometer example"));

// ---------- 2. guessing the setup ----------
function profile(col) {
    const vals = ys.rows.map(r => r[col]).filter(v => !isMissing(v)).map(v => String(v).trim());
    const distinct = new Set(vals);
    const numeric = vals.length > 0 && vals.every(v => !isNaN(+v));
    return {col, n: vals.length, k: distinct.size, numeric};
}
function setup() {
    const prof = ys.cols.map(profile);
    const find = re => prof.find(p => re.test(p.col));
    const group = find(/^(country|group|class|team|region|school|section|state|city)$/i) || prof.find(p => !p.numeric && p.k >= 2 && p.k <= 30 && /country|group|class|region/i.test(p.col));
    const weight = find(/^(weight|wt|wgt|weights?)$/i) || prof.find(p => p.numeric && /weight|^wt/i.test(p.col));
    const gender = find(/^(gender|sex)$/i);
    const opt = (sel, choices, value) => {
        $(sel).innerHTML = `<option value="">None</option>` + choices.map(p => `<option value="${esc(p.col)}"${p.col === value ? " selected" : ""}>${esc(p.col)}</option>`).join("");
    };
    opt("ys-group", prof.filter(p => p.k >= 2 && p.k <= 60), group?.col);
    opt("ys-weight", prof.filter(p => p.numeric), weight?.col);
    opt("ys-gender", prof.filter(p => p.k >= 2 && p.k <= 6), gender?.col);
    $("ys-title").value = ys.file.replace(/\.(csv|tsv|txt)$/i, "").replace(/[_-]+/g, " ").replace(/^the /, "") ;
    if (ys.file === "the Arab Barometer example") $("ys-title").value = "Two young lives, seven countries";
    const used = new Set([group?.col, weight?.col, gender?.col].filter(Boolean));
    const qs = prof.filter(p => !used.has(p.col) && p.k >= 2 && p.k <= 12 && p.n >= 10);
    const mostlyAnswered = p => p.n >= 0.6 * ys.rows.length;           // mostly-blank columns (comments) start unticked
    const skipped = prof.filter(p => !used.has(p.col) && !qs.includes(p));
    const ticked = new Set(qs.filter(mostlyAnswered).slice(0, 8));
    $("ys-questions").innerHTML = qs.length ? qs.map(p => `<label class="ys-q"><input type="checkbox" value="${esc(p.col)}"${ticked.has(p) ? " checked" : ""}>
        <span>${esc(p.col)}</span><small>${p.k} answers</small></label>`).join("")
        : `<p class="ys-small">No column has between 2 and 12 different answers, so there are no questions to follow. Each question column should hold
           answers like “Yes / No” or “Agree / Disagree”, not numbers or free text.</p>`;
    $("ys-skipped").textContent = skipped.length ? `Not used as questions (too many different values, or almost empty): ${skipped.map(p => p.col).join(", ")}.` : "";
    $("ys-step-setup").hidden = false;
    $("ys-step-setup").scrollIntoView({behavior: reduceMotion() ? "auto" : "smooth", block: "start"});
}

$("ys-make").addEventListener("click", () => {
    const qs = Array.from(document.querySelectorAll("#ys-questions input:checked")).map(i => i.value).slice(0, YS_MAX_Q);
    if (!qs.length) return status("ys-setup-status", "Tick at least one question to follow.", true);
    ys.cfg = {title: $("ys-title").value.trim() || "Two people, one survey", group: $("ys-group").value, weight: $("ys-weight").value,
              gender: $("ys-gender").value, same: $("ys-same").checked, qs};
    status("ys-setup-status", "");
    draw();
});

// ---------- 3. the two people ----------
const wt = r => { if (!ys.cfg.weight) return 1; const w = +r[ys.cfg.weight]; return isFinite(w) && w > 0 ? w : 0; };
function pickWeighted(list) {
    const tot = d3.sum(list, wt);
    if (!tot) return list[Math.floor(Math.random() * list.length)];
    let x = Math.random() * tot;
    for (const r of list) { x -= wt(r); if (x <= 0) return r; }
    return list[list.length - 1];
}
function pronoun(r) {
    const g = ys.cfg.gender ? String(r[ys.cfg.gender] || "").trim() : "";
    if (/^(f|w|woman|women|female|girl)/i.test(g)) return "she";
    if (/^(m|man|men|male|boy)/i.test(g)) return "he";
    return "they";
}
function drawPair() {
    // people with an answer to at least half the chosen questions make better stories
    const enough = r => ys.cfg.qs.filter(q => !isMissing(r[q])).length >= Math.ceil(ys.cfg.qs.length / 2);
    const pool = ys.rows.filter(r => wt(r) > 0 && enough(r));
    if (pool.length < 2) return null;
    const a = pickWeighted(pool);
    let others = pool.filter(r => r !== a && (!ys.cfg.same || !ys.cfg.group || r[ys.cfg.group] === a[ys.cfg.group]));
    if (ys.cfg.gender) {
        const diff = others.filter(r => String(r[ys.cfg.gender]).trim() !== String(a[ys.cfg.gender]).trim() && !isMissing(r[ys.cfg.gender]));
        if (diff.length) others = diff;
    }
    if (!others.length) others = pool.filter(r => r !== a);
    const b = pickWeighted(others);
    const used = new Set();
    const name = r => { const list = YS_NAMES[pronoun(r)].filter(n => !used.has(n)); const n = list[Math.floor(Math.random() * list.length)]; used.add(n); return n; };
    return [a, b].map(r => ({r, name: name(r), pr: pronoun(r), colors: [d3.schemeTableau10[Math.floor(Math.random() * 10)], ["#3b2a24", "#6b4a2a", "#1d1b18", "#8a5a3a"][Math.floor(Math.random() * 4)], ["#f2c9a0", "#d9a77a", "#a8714a", "#7a4e33"][Math.floor(Math.random() * 4)]]}));
}

// a small pixel person: top colour, hair, skin (illustration only)
function figure(p, size = 56) {
    const [top, hair, skin] = p.colors;
    const R = (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
    return `<svg class="ys-fig" viewBox="0 0 12 16" width="${size}" height="${size * 16 / 12}" role="img" aria-label="${esc(p.name)}, illustration" shape-rendering="crispEdges">
        ${R(3, 0, 6, 2, hair)}${R(2, 1, 8, 2, hair)}${R(3, 3, 6, 4, skin)}${R(4, 4, 1, 1, "#2a1a1c")}${R(7, 4, 1, 1, "#2a1a1c")}
        ${p.pr === "she" ? R(2, 3, 1, 5, hair) + R(9, 3, 1, 5, hair) : ""}${R(5, 7, 2, 1, skin)}
        ${R(2, 8, 8, 6, top)}${R(1, 9, 1, 4, top)}${R(10, 9, 1, 4, top)}${R(3, 14, 2, 2, "#3b2a24")}${R(7, 14, 2, 2, "#3b2a24")}</svg>`;
}

// ---------- 4. the story ----------
function shares(q, rows) {
    const ok = rows.filter(r => !isMissing(r[q]) && wt(r) > 0);
    const tot = d3.sum(ok, wt);
    const by = d3.rollups(ok, v => d3.sum(v, wt), r => String(r[q]).trim()).map(([k, w]) => ({k, v: tot ? 100 * w / tot : 0}));
    return {n: ok.length, list: by.sort((a, b) => b.v - a.v)};
}
function draw() {
    ys.pair = drawPair();
    if (!ys.pair) return status("ys-setup-status", "Not enough people with answers to make a story. Try ticking different questions.", true);
    const [A, B] = ys.pair, g = ys.cfg.group;
    const where = p => g && !isMissing(p.r[g]) ? ` from <strong>${esc(p.r[g])}</strong>` : "";
    $("ys-story-title").textContent = ys.cfg.title;
    $("ys-cast").innerHTML = `<div class="ys-pair">${ys.pair.map(p => `<div class="ys-person">${figure(p, 64)}<p><strong>${esc(p.name)}</strong>${where(p)}
          <span class="ys-invented">invented name</span></p></div>`).join("")}</div>
        <p class="ys-intro">We picked <strong>${esc(A.name)}</strong> and <strong>${esc(B.name)}</strong> at random from the
          ${ys.rows.length.toLocaleString("en-US")} people in your data${ys.cfg.weight ? `, weighted by “${esc(ys.cfg.weight)}”` : ""}. Their answers are
          real rows from your file. Over the next ${ys.cfg.qs.length} chapter${ys.cfg.qs.length > 1 ? "s" : ""}, follow them question by question,
          always next to ${g ? `everyone else in their ${ys.cfg.same && A.r[g] === B.r[g] ? `group (${esc(A.r[g])})` : "groups"}` : "everyone else"}.</p>`;
    ys.chapters = [...ys.cfg.qs.map((q, i) => ({n: i + 1, q, label: q})), {n: null, label: "Their journey"}];
    $("ys-toc").innerHTML = `<ol>${ys.chapters.map((c, i) => `<li><button type="button" data-i="${i}">${c.n ? `${c.n}` : "★"}<span>${esc(c.label)}</span></button></li>`).join("")}</ol>`;
    $("ys-toc").querySelectorAll("button").forEach(b => b.addEventListener("click", () => go(+b.dataset.i)));
    $("ys-step-story").hidden = false;
    $("ys-step-file").hidden = true;
    $("ys-step-setup").hidden = true;
    go(0);
}

function compareRows(p) {
    const g = ys.cfg.group;
    return g && !isMissing(p.r[g]) ? {rows: ys.rows.filter(r => r[g] === p.r[g]), where: `in ${esc(p.r[g])}`} : {rows: ys.rows, where: "in your data"};
}
function figs(k, cls) {
    let s = "";
    for (let i = 0; i < 10; i++) s += `<svg class="ys-mini${i < k ? " is-on " + cls : ""}" viewBox="0 0 6 9" aria-hidden="true" shape-rendering="crispEdges"><rect x="2" y="0" width="2" height="2"/><rect x="1" y="3" width="4" height="4"/><rect x="1" y="7" width="1" height="2"/><rect x="4" y="7" width="1" height="2"/></svg>`;
    return s;
}
// words instead of numbers in the story text (the exact percentages stay in the pictures)
const PR = {she: {s: "she", o: "her", p: "her"}, he: {s: "he", o: "him", p: "his"}, they: {s: "they", o: "them", p: "their"}};
const vb = (p, one, many) => p.pr === "they" ? many : one;              // she answers / they answer
function share(v) {
    if (v >= 90) return "almost everyone";
    if (v >= 70) return "most people";
    if (v >= 55) return "more than half of people";
    if (v >= 45) return "about half of people";
    if (v >= 38) return "about two in five people";
    if (v >= 29) return "about one in three people";
    if (v >= 22) return "about one in four people";
    if (v >= 17) return "about one in five people";
    if (v >= 12) return "about one in seven people";
    if (v >= 7) return "about one in ten people";
    return "very few people";
}
function verdict(rank, v) {
    if (rank === 0) return v >= 50 ? "the answer most people gave" : "the most common answer, though far from everyone’s";
    if (v >= 25) return "a common answer, though not the most popular";
    if (v >= 10) return "a less common answer";
    return "a rare answer";
}
const OPEN = ["Next comes a simple question", "The story turns to this", "Now they are asked", "Then comes this question", "Here is the next question"];

function go(i) {
    ys.ch = i;
    const c = ys.chapters[i], [A, B] = ys.pair;
    $("ys-toc").querySelectorAll("button").forEach((b, k) => b.toggleAttribute("aria-current", k === i));
    if (c.n) {
        const q = c.q, ans = p => isMissing(p.r[q]) ? null : String(p.r[q]).trim();
        const cmpA = compareRows(A), cmpB = compareRows(B);
        const sameGroup = cmpA.where === cmpB.where;
        const sh = shares(q, cmpA.rows), shB = sameGroup ? sh : shares(q, cmpB.rows), all = shares(q, ys.rows);
        const pctOf = (s, a) => { const x = s.list.find(d => d.k === a); return x ? Math.round(x.v) : 0; };
        const line = p => { const a = ans(p), s = p === A ? sh : shB, cmp = p === A ? cmpA : cmpB, n = esc(p.name), pr = PR[p.pr];
            if (a == null) return `<strong>${n}</strong> leaves this one blank. Maybe ${pr.s} ${vb(p, "wasn’t", "weren’t")} sure, or would rather not say.`;
            const rank = s.list.findIndex(d => d.k === a), v = pctOf(s, a), top = s.list[0];
            return `<strong>${n}</strong> answers <q>${esc(a)}</q>. That puts ${pr.o} with <strong>${share(v)}</strong> ${cmp.where}:
                ${verdict(rank, v)}${rank > 0 && top ? `. The most popular answer there is <q>${esc(top.k)}</q>` : ""}.`; };
        const both = ans(A) != null && ans(B) != null;
        const together = !both ? "" : ans(A) === ans(B)
            ? `On this one, ${esc(A.name)} and ${esc(B.name)} are on the same page.`
            : `Here their stories split: ${esc(A.name)} chose <q>${esc(ans(A))}</q>, while ${esc(B.name)} chose <q>${esc(ans(B))}</q>.`;
        // the same answer, and the same people to compare with: tell it once, together
        const sameAns = both && ans(A) === ans(B) && sameGroup;
        const pairLine = () => { const a = ans(A), rank = sh.list.findIndex(d => d.k === a), v = pctOf(sh, a), top = sh.list[0];
            return `<strong>${esc(A.name)}</strong> and <strong>${esc(B.name)}</strong> both answer <q>${esc(a)}</q>. On this one they are on the same page,
                along with <strong>${share(v)}</strong> ${cmpA.where}: ${verdict(rank, v)}${rank > 0 && top ? `. The most popular answer there is <q>${esc(top.k)}</q>` : ""}.`; };
        const groupTop = sh.list[0]?.k, allTop = all.list[0]?.k;
        const wider = ys.cfg.group && groupTop && allTop ? (groupTop === allTop
            ? `Across your whole file the favourite answer is the same, <q>${esc(allTop)}</q>, so ${cmpA.where.replace(/^in /, "")} is not unusual on this question.`
            : `Across your whole file, though, the favourite answer is <q>${esc(allTop)}</q>, so ${cmpA.where.replace(/^in /, "")} stands out a little here.`) : "";
        const nextQ = ys.cfg.qs[c.n];
        const opener = `${OPEN[(c.n - 1) % OPEN.length]}${c.n === 1 ? ", the first of their story" : ""}.`;
        const rowHtml = d => { const k = Math.round(d.v / 10);
            const mine = [A, B].filter(p => ans(p) === d.k && (sameGroup || p === A));
            return `<li class="ys-ans${mine.length ? " is-theirs" : ""}"><span class="ys-ans-k">${esc(d.k)}</span><span class="ys-figs">${figs(k, mine.length ? "is-theirs" : "")}</span>
                <span class="ys-ans-v">${Math.round(d.v)}%</span><span class="ys-who">${mine.map(p => figure(p, 18)).join("")}</span></li>`; };
        $("ys-chapter").innerHTML = `<article class="ys-ch">
            <p class="ys-kicker">Chapter ${c.n} of ${ys.cfg.qs.length}</p>
            <h3 class="ys-q-title">${esc(q)}</h3>
            <div class="ys-bridge"><div class="ys-bridge-faces">${figure(A, 34)}${figure(B, 34)}</div>
              <div><p class="ys-opener">${opener}</p>${sameAns ? `<p>${pairLine()}</p>` : `<p>${line(A)}</p><p>${line(B)}</p>${together ? `<p class="ys-together">${together}</p>` : ""}`}</div></div>
            <p class="ys-sub">How everyone ${cmpA.where} answered <small>(${sh.n.toLocaleString("en-US")} people; each figure ≈ 10%)</small></p>
            <ol class="ys-answers">${sh.list.map(rowHtml).join("")}</ol>
            ${!sameGroup ? `<p class="ys-sub">And ${cmpB.where}, where ${esc(B.name)} lives</p><ol class="ys-answers">${shB.list.map(d => {
                const theirs = ans(B) === d.k; return `<li class="ys-ans${theirs ? " is-theirs" : ""}"><span class="ys-ans-k">${esc(d.k)}</span><span class="ys-figs">${figs(Math.round(d.v / 10), theirs ? "is-theirs" : "")}</span>
                <span class="ys-ans-v">${Math.round(d.v)}%</span><span class="ys-who">${theirs ? figure(B, 18) : ""}</span></li>`; }).join("")}</ol>` : ""}
            ${wider ? `<p class="ys-after">${wider}</p>` : ""}
            ${nextQ ? `<p class="ys-after ys-next-q">Next, ${esc(A.name)} and ${esc(B.name)} are asked: <q>${esc(nextQ)}</q></p>`
                    : `<p class="ys-after ys-next-q">That was the last question. Next: a look back at their whole journey.</p>`}
          </article>`;
    } else {
        const road = p => {
            let typical = 0, counted = 0;
            const stops = ys.cfg.qs.map((q, k) => {
                const a = isMissing(p.r[q]) ? null : String(p.r[q]).trim(), cmp = compareRows(p), s = shares(q, cmp.rows);
                if (a == null) return `<li class="ys-stop is-missing"><p class="ys-stop-n">${k + 1}</p><p class="ys-stop-a">left blank</p></li>`;
                const same = Math.round(s.list.find(d => d.k === a)?.v || 0), top = s.list[0]?.k === a;
                counted++; if (top) typical++;
                return `<li class="ys-stop"><p class="ys-stop-n">${k + 1} · ${esc(q.length > 38 ? q.slice(0, 36) + "…" : q)}</p><p class="ys-stop-a">${esc(a)}</p>
                    <span class="ys-figs">${figs(Math.round(same / 10), "is-theirs")}</span><p class="ys-stop-s"><b>${same}%</b> answered the same${top ? " (the most common answer)" : ""}</p></li>`;
            }).join("");
            return `<div class="ys-road-person"><div class="ys-person">${figure(p, 48)}<p><strong>${esc(p.name)}</strong></p></div><ol class="ys-road">${stops}</ol>
                <p class="ys-sum"><strong>${esc(p.name)}</strong> gave the most common answer in ${typical} of ${counted} chapters. Nobody is entirely typical.</p></div>`;
        };
        // the story of the whole journey, in words
        const stats = ys.pair.map(p => {
            let typical = 0, counted = 0, rarest = null;
            ys.cfg.qs.forEach(q => {
                const a = isMissing(p.r[q]) ? null : String(p.r[q]).trim(); if (a == null) return;
                const s = shares(q, compareRows(p).rows), v = s.list.find(d => d.k === a)?.v || 0;
                counted++; if (s.list[0]?.k === a) typical++;
                if (!rarest || v < rarest.v) rarest = {q, a, v};
            });
            return {p, typical, counted, rarest};
        });
        const agreed = ys.cfg.qs.filter(q => !isMissing(A.r[q]) && String(A.r[q]).trim() === String(B.r[q]).trim());
        const [sa, sb] = stats, closer = sa.typical / (sa.counted || 1) >= sb.typical / (sb.counted || 1) ? sa : sb, other = closer === sa ? sb : sa;
        const ending = `Over ${ys.cfg.qs.length} chapter${ys.cfg.qs.length > 1 ? "s" : ""}, ${esc(A.name)} and ${esc(B.name)} agreed on
            ${agreed.length === 0 ? "nothing at all" : agreed.length === 1 ? `one question (<q>${esc(agreed[0])}</q>)` : `${agreed.length} questions`}.
            ${esc(closer.p.name)} stayed closer to the crowd, giving the most common answer ${closer.typical} time${closer.typical === 1 ? "" : "s"};
            ${esc(other.p.name)} took more of ${PR[other.p.pr].p} own path${other.rarest ? `, most of all on <q>${esc(other.rarest.q)}</q>, where ${PR[other.p.pr].s}
            ${vb(other.p, "answered", "answered")} <q>${esc(other.rarest.a)}</q>, an answer only ${share(other.rarest.v)} gave` : ""}.
            Neither of them is “typical”: real people rarely are.`;
        $("ys-chapter").innerHTML = `<article class="ys-ch"><p class="ys-kicker">The end</p><h3 class="ys-q-title">Their journey</h3>
            <div class="ys-bridge"><div class="ys-bridge-faces">${figure(A, 34)}${figure(B, 34)}</div><div><p>${ending}</p></div></div>
            <p class="ys-intro">Below, one road each, one stop per chapter: what they answered, and how many people like them answered the same.</p>
            ${ys.pair.map(road).join("")}
            <p class="ys-small">Two people picked at random are a way into the data, not a summary of it. Draw again and the story changes; the numbers do not.</p></article>`;
    }
    const prev = ys.chapters[i - 1], next = ys.chapters[i + 1];
    $("ys-turn").innerHTML = `${prev ? `<button type="button" class="ys-btn" data-go="${i - 1}">← ${prev.n ? `Chapter ${prev.n}` : prev.label}</button>` : "<span></span>"}
        ${next ? `<button type="button" class="ys-btn ys-btn-main" data-go="${i + 1}">${next.n ? `Next: chapter ${next.n}` : "Next: their journey"} →</button>` : ""}`;
    $("ys-turn").querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => {
        go(+b.dataset.go);
        $("ys-step-story").scrollIntoView({behavior: reduceMotion() ? "auto" : "smooth", block: "start"});
    }));
}

$("ys-redraw").addEventListener("click", draw);
$("ys-edit").addEventListener("click", () => { $("ys-step-setup").hidden = false; $("ys-step-file").hidden = false; $("ys-step-story").hidden = true; });
$("ys-print").addEventListener("click", () => window.print());
