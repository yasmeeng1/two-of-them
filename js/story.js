/*
 * story.js - the English-class version: the site as a book of chapters that follow two people.
 *
 * StoryMode   One chapter on screen at a time (the chapter bar at the top is the table of contents; "Next chapter" at
 *             the end of each one turns the page). The two people chosen in "Meet them" (or on the map) are the
 *             story's pair: every chapter opens with a card that tells their part of it, written from their own
 *             survey answers. Readers can still click other countries in any chart; a chip in the chapter bar brings
 *             them back to the pair. #ch-<key> in the URL opens a chapter directly.
 * StoryCard   The opening card of a chapter: the pair, and two short paragraphs built only from their answers.
 * JourneyRecap The epilogue: two roads, one per person, with a stop for each chapter. Each stop shows their answer,
 *             and how many young people of the same gender in their country answered the same way (a row of ten
 *             figures), so two lives are always set beside everyone else.
 * Every sentence about the pair comes from data/respondents.csv (their answers, with invented names). Nothing about
 * them is made up: where they were not asked a question, the card says so.
 */
const STORY_CHAPTERS = [
    {key: "prologue", label: "The opening", sections: ["home"]},     // the map is no longer shown: "back" from Meet them replays the opening
    {key: "meet", label: "Meet them", sections: ["cast"]},
    {key: "basics", n: 1, label: "Getting by", sections: ["basics", "home-problems", "trust"]},
    {key: "jobs", n: 2, label: "Work", sections: ["jobs"]},
    {key: "voice", n: 3, label: "A voice", sections: ["voice", "square"]},
    {key: "gender", n: 4, label: "Women and men", sections: ["gender"]},
    {key: "exit", n: 5, label: "Leaving", sections: ["exit", "build"]},
    {key: "future", n: 6, label: "The next generation", sections: ["future"]},
    {key: "epilogue", label: "Their journey", sections: ["recap", "act"]},
    {key: "notes", n: 7, label: "Notes on the data", sections: ["notes"]}
];

// ---------- turning answers into sentences (only what they said) ----------
const SP = r => r.gender === "Woman" ? {s: "she", o: "her", p: "her", S: "She", P: "Her"} : {s: "he", o: "him", p: "his", S: "He", P: "His"};
const lower = t => String(t || "").toLowerCase();
const AGREE = {"Strongly agree": "strongly agrees", "Agree": "agrees", "Disagree": "disagrees", "Strongly disagree": "strongly disagrees"};
const notAsked = (r, what) => `${SP(r).S} was not asked ${what}.`;
const said = (r, ind) => personState(r, ind);      // yes / no / na / none

// Each sentence restates one of the person's own answers in plain, warm words. Nothing is added that they did not say:
// no families, jobs, places or feelings beyond the answer itself.
const NAME = r => r.__name || "";
const STORY_TEXT = {
    basics: r => {
        const p = SP(r), n = NAME(r), out = [];
        const inc = {"Yes- able to save": `Money is not the worry at home for ${n}: ${p.p} household’s income covers what it needs, with a little put aside.`,
                     "Yes- without notable difficulties": `At home, ${n}’s household gets by: the income covers the bills without much trouble.`,
                     "No- face some difficulties": `At home, money runs short for ${n}’s household: the income doesn’t cover everything, and that brings difficulties.`,
                     "No- face significant difficulties": `Money is a real struggle in ${n}’s home: the income doesn’t cover what the household needs, and the difficulties are serious.`}[r.cant_cover];
        out.push(inc || `${n} did not say whether ${p.p} household’s income covers its needs.`);
        const short = said(r, "cant_cover") === "yes";
        const food = {"Often true": "Often in the past month, the food ran out before there was money to buy more.",
                      "Sometimes true": "Some days in the past month, the food ran out before there was money to buy more.",
                      "Never true": short ? "Still, there was always food: it never ran out before the money for more came." : "There was always enough food in the past month."}[r.food_ran_out];
        if (food) out.push(food);
        const pw = {Daily: "And every day, the lights go out.", Weekly: "Every week, the power cuts out.",
                    Monthly: "Now and then, about once a month, the power cuts out.", "Only a few times a year": "The power rarely cuts out, only a few times a year.",
                    Never: "The lights stay on: the power never cuts out."}[r.power_cuts];
        if (pw) out.push(pw);
        return out.join(" ");
    },
    jobs: r => {
        const p = SP(r), n = NAME(r), out = [];
        const self = r.gender === "Woman" ? "herself" : "himself";
        const work = {Employed: `${n} has a job.`, "Self-Employed": `${n} works for ${self}.`, "A student": `${n} is a student, still studying.`,
                      Unemployed: `${n} is out of work.`, "A housewife": `${n} keeps house, looking after the home.`, Retired: `${n} is retired.`}[r.unemployed];
        out.push(work || `${n} describes ${p.p} work as “${lower(r.unemployed)}”.`);
        const w = {Frequently: `Ask ${p.o} how people get jobs, and ${p.s} will tell you: you often need wasta, someone who knows someone.`,
                   Sometimes: `${p.S} thinks that sometimes, getting a job takes wasta: someone who knows someone.`,
                   Rarely: `${p.S} thinks wasta, knowing the right person, is rarely needed to get a job.`,
                   Never: `${p.S} thinks you never need wasta, knowing the right person, to get a job.`}[r.wasta_job];
        if (w) out.push(w);
        const e = {"Very bad": "very bad", Bad: "bad", Good: "good", "Very good": "very good"}[r.econ_bad];
        if (e) out.push(`When ${p.s} looks at the economy around ${p.o}, ${p.s} sees it as ${e}.`);
        return out.join(" ");
    },
    voice: r => {
        const p = SP(r), n = NAME(r), out = [], v = said(r, "voted");
        out.push(v === "yes" ? `When the last parliamentary election came, ${n} went and voted.`
            : v === "no" ? `When the last parliamentary election came, ${n} did not cast a vote.`
            : v === "na" ? `${n} was not asked about voting.` : `${n} did not say whether ${p.s} voted.`);
        const d = {"Strongly agree": `${v === "no" ? "Still, " + p.s : p.S} believes deeply that democracy, for all its flaws, is better than any other system.`,
                   Agree: `${v === "no" ? "Still, " + p.s : p.S} believes democracy, for all its flaws, is better than other systems.`,
                   Disagree: `${p.S} is not convinced that democracy is better than other systems.`,
                   "Strongly disagree": `${p.S} strongly doubts that democracy is better than other systems.`}[r.democracy_best];
        if (d) out.push(d);
        return out.join(" ");
    },
    gender: r => {
        const p = SP(r), out = [], n = NAME(r);
        const a = {"Strongly agree": `${n} strongly believes men make better political leaders than women.`,
                   Agree: `${n} thinks men make better political leaders than women.`,
                   Disagree: `${n} does not think men make better political leaders than women.`,
                   "Strongly disagree": `${n} firmly rejects the idea that men make better political leaders than women.`}[r.men_better_leaders];
        const b = {"Strongly agree": `At home, ${p.s} strongly agrees that a man should have the final say in family decisions.`,
                   Agree: `At home, ${p.s} agrees that a man should have the final say in family decisions.`,
                   Disagree: `At home, ${p.s} disagrees that a man should have the final say in family decisions.`,
                   "Strongly disagree": `At home, ${p.s} strongly disagrees that a man should have the final say in family decisions.`}[r.man_final_say];
        if (a) out.push(a);
        if (b) out.push(b);
        return out.join(" ") || `${p.S} was not asked these questions.`;
    },
    exit: r => {
        const p = SP(r), n = NAME(r), t = said(r, "thought_emigrating");
        if (t === "no") return `${n} has never thought about leaving ${r.country}.`;
        if (t !== "yes") return `${n} did not say whether ${p.s} has thought about leaving.`;
        const out = [`${n} has thought about leaving ${r.country}.`];
        if (r.emig_reasons) out.push(`The reasons ${p.s} gives: ${lower(r.emig_reasons).split("; ").join(" and ")}.`);
        if (r.destinations) out.push(`If ${p.s} went, ${p.s} thinks of ${r.destinations.split("; ").join(" or ")}.`);
        const np = said(r, "would_go_no_papers");
        if (np === "yes") out.push(`${p.S} would go even without the right papers.`);
        if (np === "no") out.push(`But ${p.s} would only go with the right papers.`);
        out.push(`Thinking about it is not the same as going: ${p.s} is still in ${r.country} when ${p.s} answers.`);
        return out.join(" ");
    },
    future: r => {
        const p = SP(r), n = NAME(r), out = [];
        const life = {Better: `Looking back, ${n} feels ${p.p} life is better than ${p.p} parents’ was.`,
                      Same: `Looking back, ${n} feels ${p.p} life is about the same as ${p.p} parents’.`,
                      Worse: `Looking back, ${n} feels ${p.p} life is worse than ${p.p} parents’ was.`}[r.life_better_parents];
        out.push(life || `${n} did not compare ${p.p} life with ${p.p} parents’.`);
        const kids = {Better: `And looking ahead, ${p.s} has hope: ${p.s} expects ${p.p} children’s lives to be better than ${p.p} own.`,
                      Same: `Looking ahead, ${p.s} expects ${p.p} children’s lives to be much like ${p.p} own.`,
                      Worse: `Looking ahead, ${p.s} worries: ${p.s} expects ${p.p} children’s lives to be worse than ${p.p} own.`}[r.children_better];
        out.push(kids || `What ${p.p} children’s lives will be like, ${p.s} cannot say yet.`);
        return out.join(" ");
    }
};
// one line about the two of them together, after their two paragraphs
const STORY_BOTH = {
    basics: (w, m) => { const a = said(w, "cant_cover"), b = said(m, "cant_cover");
        return a === "yes" && b === "yes" ? `Two homes, one worry: in neither house does the income cover what is needed.`
            : a === "no" && b === "no" ? `Both of their households manage on what they have.`
            : (a === "yes" || b === "yes") && (a === "no" || b === "no") ? `Same country, different kitchens: one household gets by, the other does not.` : ""; },
    jobs: (w, m) => w.wasta_job === "Frequently" && m.wasta_job === "Frequently" ? `Both of them believe that, where they live, who you know opens doors.`
        : w.wasta_job && m.wasta_job && w.wasta_job !== m.wasta_job && !/Not asked/.test(w.wasta_job + m.wasta_job) ? `They don’t see the job market quite the same way.` : "",
    voice: (w, m) => { const a = said(w, "voted"), b = said(m, "voted");
        return a === "yes" && b === "yes" ? `Both of them made their voices heard at the ballot box.` : a === "no" && b === "no" ? `Neither of them voted last time.`
            : a !== b && ["yes", "no"].includes(a) && ["yes", "no"].includes(b) ? `One voted, one did not.` : ""; },
    gender: (w, m) => { const a = said(w, "men_better_leaders"), b = said(m, "men_better_leaders");
        return a === b && ["yes", "no"].includes(a) ? `On who should lead, they share the same view.` : ["yes", "no"].includes(a) && ["yes", "no"].includes(b) ? `On who should lead, they see the world differently.` : ""; },
    exit: (w, m) => { const a = said(w, "thought_emigrating"), b = said(m, "thought_emigrating");
        return a === "no" && b === "no" ? `Neither of them has thought about leaving home.` : a === "yes" && b === "yes" ? `Both of them have, at some point, thought about leaving.`
            : a !== b && ["yes", "no"].includes(a) && ["yes", "no"].includes(b) ? `One of them has thought about leaving; the other never has.` : ""; },
    future: (w, m) => w.children_better === "Better" && m.children_better === "Better" ? `Whatever their own lives are like, both of them hope for better for the next generation.`
        : w.life_better_parents === m.life_better_parents && w.life_better_parents ? `Looking back, they feel the same way about how their lives compare.`
        : w.children_better === m.children_better && w.children_better ? `Whatever they feel about the past, they expect the same for the next generation.` : ""
};
// the opening portrait in "Meet them": who they are, in their own answers
function storyMeet(r) {
    const p = SP(r), n = NAME(r), out = [r.age ? `${n} is ${r.age}, a young ${r.gender === "Woman" ? "woman" : "man"} living in ${r.country}.`
                                    : `${n} is a young ${r.gender === "Woman" ? "woman" : "man"}, between 18 and 29, living in ${r.country}.`];
    const work = {Employed: `${p.S} has a job.`, "Self-Employed": `${p.S} works for ${r.gender === "Woman" ? "herself" : "himself"}.`, "A student": `${p.S} is a student.`,
                  Unemployed: `${p.S} is out of work.`, "A housewife": `${p.S} keeps house.`, Retired: `${p.S} is retired.`}[r.unemployed];
    if (work) out.push(work);
    const t = said(r, "thought_emigrating");
    if (t === "yes") out.push(`${p.S} has thought about leaving.`);
    if (t === "no") out.push(`${p.S} has never thought about leaving.`);
    const kids = {Better: `And ${p.s} believes the next generation will have it better.`, Same: `${p.S} expects the next generation’s lives to be much like ${p.p} own.`,
                  Worse: `${p.S} worries the next generation will have it worse.`}[r.children_better];
    if (kids) out.push(kids);
    return out.join(" ");
}
const STORY_LEAD = {
    basics: "Before jobs, votes or leaving, there is getting through the month.",
    jobs: "Next, work: having it, finding it, and what people believe it takes.",
    voice: "Then, having a say: at the ballot box, and in the days between elections.",
    gender: "At home and in public, who should lead?",
    exit: "Some people their age think about leaving. Did they?",
    future: "Finally, they look back at their parents, and forward at their children."
};

class StoryMode {

    constructor({cast, store, dispatcher, journey, cards, recap, seed}) {
        this.seed = seed;
        this.cast = cast; this.store = store; this.dispatcher = dispatcher; this.journey = journey;
        this.cards = cards; this.recap = recap;
        this.i = 0;
        this.storyState = null;
        this.focusState = null;
        this.reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        this.sections = STORY_CHAPTERS.map(c => c.sections.map(id => document.getElementById(id)).filter(Boolean));
        this.sections.forEach(list => list[0]?.classList.add("story-first"));
        this.live = d3.select("body").append("p").attr("class", "sr-only").attr("aria-live", "polite");
        document.body.classList.add("story-mode");
        // the big switch in the top corner, and every "make your own" link uses the same switch-over
        this.switch = modeSwitch("read");
        document.querySelectorAll('a[href="your-story.html"]').forEach(a => a.addEventListener("click", e => { e.preventDefault(); goMake(a); }));
        this.addEndPopup();
        this.addTips();
        this.addBanner();
        this.addSeedNote();
        this.addTurns();
        this.addFollowChip();
        // the map's scroll cue becomes "begin"; scrolling down past the map also begins
        d3.select("#home-scroll").on("click", e => { e.preventDefault(); this.go(1); })
            .select("span").text("Begin: meet the two people we follow");
        let pull = 0;
        window.addEventListener("wheel", e => {
            if (this.i !== 0 || document.body.classList.contains("intro-open")) return;
            const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
            pull = e.deltaY > 0 && atBottom ? pull + e.deltaY : 0;
            if (pull > 260) { pull = 0; this.go(1); }
        }, {passive: true});
        window.addEventListener("hashchange", () => this.fromHash());
    }

    fromHash() {
        const k = location.hash.replace("#ch-", "");
        const i = STORY_CHAPTERS.findIndex(c => c.key === k);
        this.go(i >= 1 ? i : 1, {fromHash: true});
    }

    // one chapter visible; charts that measured themselves while hidden get a resize to lay out again
    go(i, opts = {}) {
        // no map in this version: going "before" Meet them replays the opening, with Meet them waiting underneath
        if (i <= 0) { if (this.openIntro) this.openIntro(); i = 1; }
        i = Math.max(1, Math.min(STORY_CHAPTERS.length - 1, i));
        this.i = i;
        this.sections.forEach((list, k) => list.forEach(el => { el.hidden = k !== i; }));
        const ch = STORY_CHAPTERS[i];
        if (!opts.fromHash) history.replaceState(null, "", i === 0 ? location.pathname + location.search : `#ch-${ch.key}`);
        this.journey.setCurrent(ch.sections[0]);
        this.journey.show(i !== 0);
        window.scrollTo({top: 0, behavior: "auto"});
        requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
        // entering a chapter brings the page back to the pair we follow, if the reader was looking elsewhere
        if (i >= 1 && this.storyState && this.focusState && this.focusState.country !== this.storyState.country)
            this.dispatcher.call("focus", null, {country: this.storyState.country, woman: this.storyState.woman, man: this.storyState.man});
        const title = ch.n ? `Chapter ${ch.n}: ${ch.label}` : ch.label;
        document.title = `${title} · Behind the Headlines`;
        this.live.text(title);
        if (!opts.fromHash && i > 0) {
            const h = this.sections[i][0]?.querySelector(".story-card h2, h2");
            if (h) { h.setAttribute("tabindex", "-1"); h.focus({preventScroll: true}); }
        }
        this.updateChip();
        this.footArrows();
        // first visit: a very short walkthrough of the things you can click
        if (i === 1 && !Tour.done("meet")) this.whenFree(() => this.tour("meet"));
        if (i >= 2 && i <= 7 && !Tour.done("chapter")) this.whenFree(() => this.tour("chapter"));
    }

    // the footer: ← previous chapter / next chapter →, for whichever chapter is open
    footArrows() {
        const nav = document.getElementById("foot-arrows");
        if (!nav) return;
        const name = c => c ? (c.n ? `Chapter ${c.n}: ${c.label}` : c.label) : "";
        const prev = STORY_CHAPTERS[this.i - 1], next = STORY_CHAPTERS[this.i + 1];
        nav.innerHTML = `${prev ? `<button type="button" class="fa-btn fa-prev" aria-label="Previous: ${name(prev)}"><span class="fa-arrow" aria-hidden="true">←</span>
                <span><small>Previous</small>${name(prev)}</span></button>` : `<span class="fa-gap"></span>`}
            ${next ? `<button type="button" class="fa-btn fa-next" aria-label="Next: ${name(next)}"><span><small>Next</small>${name(next)}</span>
                <span class="fa-arrow" aria-hidden="true">→</span></button>` : ""}`;
        nav.querySelector(".fa-prev")?.addEventListener("click", () => this.go(this.i - 1));
        nav.querySelector(".fa-next")?.addEventListener("click", () => this.go(this.i + 1));
    }

    // wait for the opening (and its fade) to be gone before showing tips
    whenFree(fn) {
        clearTimeout(this._tipWait);
        const tryIt = n => {
            if (document.body.classList.contains("intro-open") || document.querySelector("dialog[open]")) {
                if (n < 40) this._tipWait = setTimeout(() => tryIt(n + 1), 250);
                return;
            }
            this._tipWait = setTimeout(fn, 700);
        };
        tryIt(0);
    }

    tour(kind) {
        const first = this.sections[this.i]?.[0];
        const st = this.storyState, w = st && this.cast.person(st.woman), m = st && this.cast.person(st.man);
        const two = w ? `<strong>${this.cast.name(w)}</strong> and <strong>${this.cast.name(m)}</strong>` : "these two people";
        const steps = kind === "meet" ? [
            {el: () => document.querySelector(".story-meet") || document.querySelector(".story-seed"), title: "Your story starts with these two",
             text: `The story follows ${two} from ${st ? st.country : "one country"}, picked at random from the survey just for you. Every chapter is told through them, unless you choose someone else.`},
            {el: "#cast-strip", title: "Meet anyone", text: `${two} are only the default. Here are two people from every country: tap a country to follow its two people instead.`},
            {el: "#cast-tabs", title: "Compare their answers", text: "Pick a question to colour everyone by how they answered it."},
            {el: ".story-redraw", title: "New people, new story", text: "Or let chance pick again: draw two different people at random, any time."},
            {el: ".jr-list", title: "Chapters", text: "Jump between chapters here, or use “Next” at the bottom of each one."},
            {el: ".ms-switch", title: "Your own data", text: "Flip this to make a story like this from your own spreadsheet."}
        ] : [
            {el: () => first?.querySelector(".story-card"), title: "Their part of the chapter",
             text: `Each chapter opens with ${two}, the two picked at random for you, told through their own answers.`},
            {el: () => first?.querySelector(".scene, .sc-scroller, .house, #job-notice, .viz-card, figure"), title: "Click around the pictures",
             text: `The picture starts on ${st ? st.country : "their country"}, where ${two} live. Every other country is in it too: click one (in any chart) to see its numbers and its people.`},
            {el: ".jr-follow", title: "Back to your two", text: `Looking at another country? This brings you back to ${two}.`}
        ];
        new Tour(kind, steps).start();
    }

    addTips() {
        const b = document.createElement("button");
        b.type = "button"; b.className = "tips-btn"; b.innerHTML = `<span aria-hidden="true">?</span> Tips`;
        b.setAttribute("aria-label", "Show tips: what you can click on this page");
        b.addEventListener("click", () => this.tour(this.i === 1 ? "meet" : "chapter"));
        document.body.appendChild(b);
    }

    // at the end of the book: an invitation to make your own story (once per visit)
    addEndPopup() {
        const dlg = document.createElement("dialog");
        dlg.className = "end-pop";
        dlg.setAttribute("aria-labelledby", "end-pop-h");
        document.body.appendChild(dlg);
        this.endPop = dlg;
        dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
        const watch = el => el && new IntersectionObserver((es, io) => {
            if (!es[0].isIntersecting || this.i < 8) return;
            let shown = false;
            try { shown = sessionStorage.getItem("end-pop-shown") === "1"; } catch (e) { /* ignore */ }
            if (shown || this.endShown) return;
            this.endShown = true;
            try { sessionStorage.setItem("end-pop-shown", "1"); } catch (e) { /* ignore */ }
            setTimeout(() => this.openEndPop(), 500);
        }, {threshold: 0.6}).observe(el);
        const ep = STORY_CHAPTERS.findIndex(c => c.key === "epilogue"), nt = STORY_CHAPTERS.findIndex(c => c.key === "notes");
        [ep, nt].forEach(k => watch(this.sections[k]?.[this.sections[k].length - 1]));
    }

    openEndPop() {
        const st = this.storyState, dlg = this.endPop;
        if (!st || !dlg) return;
        const w = this.cast.person(st.woman), m = this.cast.person(st.man);
        dlg.innerHTML = `<div class="end-pop-body">
            <button type="button" class="end-pop-x" aria-label="Close">✕</button>
            <div class="end-pop-faces" aria-hidden="true">${portraitSVG(w, {size: 64})}${portraitSVG(m, {size: 64})}<span class="end-pop-plus">+</span>
              <span class="end-pop-you">?</span></div>
            <p class="end-pop-kicker">The end of the book</p>
            <h2 id="end-pop-h">You have finished ${this.cast.name(w)} and ${this.cast.name(m)}’s story.</h2>
            <p>Every survey hides stories like theirs. Do you have one: a class survey, a club poll, any spreadsheet where each row is a person?
               Turn it into a story about two people, chapter by chapter, like this one. Your file never leaves your computer.</p>
            <div class="end-pop-actions"><button type="button" class="end-pop-go">✎ Make my own story →</button>
              <button type="button" class="end-pop-stay">Not now, keep reading</button></div></div>`;
        dlg.querySelector(".end-pop-x").addEventListener("click", () => dlg.close());
        dlg.querySelector(".end-pop-stay").addEventListener("click", () => dlg.close());
        dlg.querySelector(".end-pop-go").addEventListener("click", e => goMake(e.currentTarget));
        if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
        dlg.querySelector(".end-pop-go").focus();
    }

    // on the map: who we are following, and one obvious way in
    addBanner() {
        const head = document.querySelector("#home .home-head > div");
        if (!head) return;
        this.banner = document.createElement("div");
        this.banner.className = "story-banner";
        this.banner.setAttribute("aria-live", "polite");
        head.appendChild(this.banner);
    }

    // the map's banner: why this country, and that looking around does not change who we follow
    mapLook(country) {
        this.mapCountry = country;
        this.drawBanner();
    }

    adopt() {                              // follow the pair of the country now in focus instead
        if (!this.focusState) return;
        this.storyState = {...this.focusState};
        this.chosen = true;
        this.refresh();
    }

    drawBanner() {
        if (!this.banner || !this.storyState) return;
        const st = this.storyState, w = this.cast.person(st.woman), m = this.cast.person(st.man);
        const names = `<strong>${this.cast.name(w)}</strong> and <strong>${this.cast.name(m)}</strong>`;
        const look = this.mapCountry && this.mapCountry !== st.country ? this.mapCountry : null;
        const hasPair = look && this.cast.pair(look);
        const msg = !look
            ? `<p class="sb-who">You are following ${names}, two young people from <strong>${st.country}</strong>.</p>
               <p class="sb-hint">${this.chosen
                 ? `You chose <strong>${st.country}</strong>; the two people from it were still picked at random from its respondents.`
                 : `The map starts on <strong>${st.country}</strong> because that is where they live: the random draw picks the country as well as the two people.`}
                 You can still press any other country to look at it; the story stays with them.</p>`
            : `<p class="sb-who">You are looking at <strong>${look}</strong>. Your story still follows ${names} from <strong>${st.country}</strong>.</p>
               <p class="sb-hint">${hasPair ? `You can keep exploring, go back to ${st.country}, or follow two people from ${look} instead.`
                 : `${look} has a country file (Wave IX), but no one to follow: the story uses Wave VIII, which did not survey ${look}.`}</p>`;
        this.banner.innerHTML = `<div class="sb-faces">${portraitSVG(w, {size: 44})}${portraitSVG(m, {size: 44})}</div>
            <div class="sb-text"><p class="sb-kicker">Your story · ${this.chosen ? "country chosen by you" : "picked at random"}</p>${msg}
              <p class="sb-own">Or <a href="your-story.html">make a story like this from your own data ✎</a></p></div>
            <div class="sb-actions"><button type="button" class="sb-begin">Begin their story →</button>
              ${look ? `<button type="button" class="sb-home">Back to ${st.country}</button>` : ""}
              ${hasPair ? `<button type="button" class="sb-adopt">Follow two people from ${look}</button>` : ""}
              ${!look ? `<button type="button" class="sb-redraw">Draw two others</button>` : ""}</div>`;
        const on = (sel, f) => this.banner.querySelector(sel)?.addEventListener("click", f);
        on(".sb-begin", () => this.go(1));
        on(".sb-redraw", () => { location.href = `${location.pathname}?intro=0&story=${Math.random().toString(36).slice(2, 8)}`; });
        on(".sb-home", () => {
            this.dispatcher.call("focus", null, {country: st.country, woman: st.woman, man: st.man});
            this.mapLook(null);
        });
        on(".sb-adopt", () => { this.adopt(); this.mapLook(null); });
    }

    // each visit draws two new people; say so, and offer a new draw or a link to this exact pair
    addSeedNote() {
        const lede = document.querySelector("#cast .cs-lede");
        if (!lede) return;
        const p = document.createElement("div");
        p.className = "story-seed";
        const here = `${location.origin === "null" ? location.href.split("?")[0].split("#")[0] : location.origin + location.pathname}`;
        p.innerHTML = `<p><strong>These two were picked at random just now.</strong> Every visit draws two new people from the survey
              (one young woman and one young man from the same country), so every reader follows a different story.</p>
            <div class="story-seed-bar"><button type="button" class="story-redraw">⟳ Draw two new people</button>
              <button type="button" class="story-share">Copy a link to this story</button>
              <span class="story-seed-id">Story #${this.seed}</span></div>`;
        lede.after(p);
        const fresh = () => Math.random().toString(36).slice(2, 8);
        p.querySelector(".story-redraw").addEventListener("click", () => {
            location.href = `${here}?intro=0&story=${fresh()}#ch-meet`;
        });
        p.querySelector(".story-share").addEventListener("click", e => {
            const url = `${here}?story=${this.seed}`;
            const done = () => { e.target.textContent = "Link copied"; setTimeout(() => { e.target.textContent = "Copy a link to this story"; }, 1800); };
            if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(done, () => prompt("Copy this link:", url));
            else prompt("Copy this link:", url);
        });
    }

    // "Next chapter" at the end of every chapter, with the pair walking on a little road
    addTurns() {
        STORY_CHAPTERS.forEach((ch, i) => {
            const last = this.sections[i][this.sections[i].length - 1];
            if (!last || i === 0) return;
            const next = STORY_CHAPTERS[i + 1], prev = STORY_CHAPTERS[i - 1];
            const div = document.createElement("nav");
            div.className = "story-turn";
            div.setAttribute("aria-label", "Chapters");
            div.innerHTML = `<div class="wrap story-turn-inner">
                <button type="button" class="story-prev">← ${prev.n ? `Chapter ${prev.n}: ` : ""}${prev.label}</button>
                ${next ? `<div class="story-road" aria-hidden="true"><span class="story-walkers"></span></div>
                  <button type="button" class="story-next"><small>${i === 1 ? "Follow them into" : "Next"}</small>
                    ${next.n ? `Chapter ${next.n}: ` : ""}${next.label} →</button>` : `<p class="story-end">The end. <a href="your-story.html">Make a story from your own data →</a></p>`}
              </div>`;
            last.after(div);
            this.sections[i].push(div);
            div.querySelector(".story-prev").addEventListener("click", () => this.go(i - 1));
            div.querySelector(".story-next")?.addEventListener("click", () => this.go(i + 1));
        });
    }

    addFollowChip() {
        const nav = document.getElementById("journey");

        this.chip = d3.select(nav).append("button").attr("type", "button").attr("class", "jr-follow")
            .on("click", () => {
                if (!this.storyState) return;
                if (this.focusState && this.focusState.country !== this.storyState.country)
                    this.dispatcher.call("focus", null, {country: this.storyState.country, woman: this.storyState.woman, man: this.storyState.man});
            });
    }

    updateChip() {
        if (!this.storyState || !this.chip) return;
        const w = this.cast.person(this.storyState.woman), m = this.cast.person(this.storyState.man);
        const away = this.focusState && this.focusState.country !== this.storyState.country;
        this.chip.classed("is-away", away)
            .attr("aria-label", away ? `Back to ${this.cast.name(w)} and ${this.cast.name(m)} in ${this.storyState.country}`
                : `Following ${this.cast.name(w)} and ${this.cast.name(m)} from ${this.storyState.country}`)
            .html(`${portraitSVG(w, {size: 18})}${portraitSVG(m, {size: 18})}<span>${away
                ? `↩ Back to ${this.cast.name(w)} &amp; ${this.cast.name(m)}`
                : `Following ${this.cast.name(w)} &amp; ${this.cast.name(m)} · ${this.storyState.country}`}</span>`);
    }

    // the map and "Meet them" choose the pair; later chapters can look elsewhere without losing them
    setFocus(state) {
        this.focusState = state;
        const choosing = this.i === 1 || !this.storyState;
        const changed = choosing && (!this.storyState || this.storyState.woman !== state.woman || this.storyState.man !== state.man);
        if (changed && this.storyState) this.chosen = true;      // a change made in "Meet them"
        if (choosing) this.storyState = {...state};
        if (changed) this.refresh();
        else { this.drawBanner(); this.updateChip(); this.drawBridges(); }
    }

    // facts: {sectionId: (country, woman, man) -> sentence html}, built in main.js from the data
    initBridges(facts) {
        this.facts = facts;
        this.bridges = new Map();
        BRIDGE_SECTIONS.forEach(id => {
            const sec = document.getElementById(id), inner = sec?.querySelector(".slide-inner");
            if (!inner || !facts[id]) return;
            const h2 = Array.from(inner.querySelectorAll("h2")).find(h => !h.closest(".story-card"));
            const div = document.createElement("div");
            div.className = "story-bridge";
            (h2 || inner.firstChild).after(div);
            this.bridges.set(id, div);
        });
        this.drawBridges();
    }

    drawBridges() {
        if (!this.bridges || !this.storyState) return;
        const st = this.storyState, w = this.cast.person(st.woman), m = this.cast.person(st.man), c = st.country;
        const away = this.focusState && this.focusState.country !== c ? this.focusState.country : null;
        document.body.classList.toggle("story-away", !!away);   // the charts' own one-line captions then describe the other country
        this.bridges.forEach((div, id) => {
            div.innerHTML = `<div class="sbr-faces" aria-hidden="true">${portraitSVG(w, {size: 34})}${portraitSVG(m, {size: 34})}</div>
                <div><p class="sbr-main">${this.facts[id](c, w, m)}</p>
                <p class="sbr-more">${away
                    ? `Below, you are looking at <strong>${away}</strong>. <button type="button" class="sbr-back">↩ Back to ${this.cast.name(w)} and ${this.cast.name(m)} in ${c}</button>`
                    : `Press another country in the picture below to compare. The story stays with ${this.cast.name(w)} and ${this.cast.name(m)}.`}</p></div>`;
            div.querySelector(".sbr-back")?.addEventListener("click", () =>
                this.dispatcher.call("focus", null, {country: c, woman: st.woman, man: st.man}));
        });
    }

    notesNames() {
        if (!this.storyState) return;
        const w = this.cast.person(this.storyState.woman), m = this.cast.person(this.storyState.man);
        document.querySelectorAll(".notes-pair-names").forEach(el => { el.textContent = `${this.cast.name(w)} and ${this.cast.name(m)}`; });
    }

    refresh() {
        // re-run the shared focus so the map pin, top bar and chapter tags show the pair now being followed
        if (this.focusState && !this._refreshing) {
            this._refreshing = true;
            this.dispatcher.call("focus", null, {country: this.focusState.country, woman: this.focusState.woman, man: this.focusState.man});
            this._refreshing = false;
        }
        this.drawBanner();
        this.drawBridges();
        this.notesNames();
        this.cards.draw(this.storyState);
        this.recap.draw(this.storyState);
        const w = this.cast.person(this.storyState.woman), m = this.cast.person(this.storyState.man);
        document.querySelectorAll(".story-walkers").forEach(el => { el.innerHTML = portraitSVG(w, {size: 26}) + portraitSVG(m, {size: 26}); });
        this.updateChip();
    }
}

// a larger line above each visual: what it shows where the pair live, how they fit, and that other countries are a click away
const BRIDGE_SECTIONS = ["basics", "home-problems", "trust", "jobs", "voice", "square", "gender", "exit", "build", "future"];

class StoryCard {
    constructor(cast) {
        this.cast = cast;
        this.slots = new Map();
        STORY_CHAPTERS.filter(c => STORY_TEXT[c.key]).forEach(c => {
            const first = document.getElementById(c.sections[0]);
            const card = document.createElement("section");
            card.className = "story-card";
            card.setAttribute("aria-labelledby", `story-h-${c.key}`);
            first.querySelector(".slide-inner").prepend(card);
            this.slots.set(c.key, card);
        });
    }
    draw(st) {
        const w = this.cast.person(st.woman), m = this.cast.person(st.man);
        w.__name = this.cast.name(w); m.__name = this.cast.name(m);
        this.drawMeet(w, m);
        STORY_CHAPTERS.filter(c => STORY_TEXT[c.key]).forEach(c => {
            this.slots.get(c.key).innerHTML = `
                <p class="story-kicker">Chapter ${c.n} · ${c.label}</p>
                <h2 id="story-h-${c.key}" class="story-h">${STORY_LEAD[c.key]}</h2>
                <div class="story-people">${[w, m].map(r => `<div class="story-person">
                    <div class="story-face">${portraitSVG(r, {size: 64, title: `${this.cast.name(r)}, portrait (illustration)`})}</div>
                    <div><p class="story-name">${this.cast.name(r)} <span>${r.gender === "Woman" ? "woman" : "man"}, ${r.age || "18–29"}, ${r.country}</span></p>
                      <p class="story-text">${STORY_TEXT[c.key](r)}</p></div></div>`).join("")}</div>
                ${STORY_BOTH[c.key] && STORY_BOTH[c.key](w, m) ? `<p class="story-both">${STORY_BOTH[c.key](w, m)}</p>` : ""}
                <p class="story-turn-to">Every sentence above is one of their own answers, put into words. Below: everyone their age, in pictures.</p>`;
        });
    }

    // "Meet them" opens with a short portrait of each person
    drawMeet(w, m) {
        if (!this.meet) {
            const lede = document.querySelector("#cast .cs-lede");
            if (!lede) return;
            this.meet = document.createElement("section");
            this.meet.className = "story-card story-meet";
            this.meet.setAttribute("aria-label", "Their story begins");
            lede.before(this.meet);
        }
        this.meet.innerHTML = `<p class="story-kicker">Their story begins</p>
            <h2 class="story-h">Two young people, two real sets of answers.</h2>
            <div class="story-people">${[w, m].map(r => `<div class="story-person">
                <div class="story-face">${portraitSVG(r, {size: 72, title: `${this.cast.name(r)}, portrait (illustration)`})}</div>
                <div><p class="story-name">${this.cast.name(r)}</p><p class="story-text">${storyMeet(r)}</p></div></div>`).join("")}</div>
            <p class="story-turn-to">They answered a long survey, the Arab Barometer, like thousands of other people. We will follow their answers, chapter by chapter.</p>`;
    }
}

// the epilogue: two roads, one stop per chapter, and how common each of their answers was
const RECAP_STOPS = [
    {ch: 1, label: "Getting by", ind: "cant_cover", yes: "income doesn’t cover costs", no: "income covers costs"},
    {ch: 2, label: "Work", ind: "unemployed", yes: "unemployed", no: "not unemployed"},
    {ch: 3, label: "A voice", ind: "voted", yes: "voted", no: "didn’t vote"},
    {ch: 4, label: "Women and men", ind: "men_better_leaders", yes: "men lead better: agrees", no: "men lead better: disagrees"},
    {ch: 5, label: "Leaving", ind: "thought_emigrating", yes: "has thought of leaving", no: "hasn’t thought of leaving"},
    {ch: 6, label: "The next generation", ind: "life_better_parents", yes: "life better than parents’", no: "life not better than parents’"}
];
class JourneyRecap {
    constructor(id, cast, store) {
        this.root = d3.select("#" + id);
        this.cast = cast; this.store = store;
    }
    figs(k) {
        let s = "";
        for (let i = 0; i < 10; i++) s += `<svg class="rc-fig${i < k ? " is-on" : ""}" viewBox="0 0 6 9" aria-hidden="true" shape-rendering="crispEdges">
            <rect x="2" y="0" width="2" height="2"/><rect x="1" y="3" width="4" height="4"/><rect x="1" y="7" width="1" height="2"/><rect x="4" y="7" width="1" height="2"/></svg>`;
        return s;
    }
    draw(st) {
        const people = [this.cast.person(st.woman), this.cast.person(st.man)];
        const row = r => {
            const g = r.gender === "Woman" ? "18-29 F" : "18-29 M", who = r.gender === "Woman" ? "young women" : "young men";
            let typical = 0, counted = 0;
            const stops = RECAP_STOPS.map(s => {
                const a = personState(r, s.ind), cell = this.store.get(r.country, g, s.ind);
                if (a === "na" || a === "none" || cell.value == null) {
                    return `<li class="rc-stop is-missing"><p class="rc-ch">Ch ${s.ch} · ${s.label}</p><p class="rc-ans">${a === "na" ? "not asked" : "no answer"}</p></li>`;
                }
                const same = Math.round(a === "yes" ? cell.value : 100 - cell.value);
                counted++; if (same >= 50) typical++;
                const ans = s.ind === "unemployed" && a === "no" ? `${lower(r.unemployed)} (not unemployed)` : a === "yes" ? s.yes : s.no;
                return `<li class="rc-stop rc-${a}"><p class="rc-ch">Ch ${s.ch} · ${s.label}</p>
                    <p class="rc-ans">${ans}</p>
                    <div class="rc-figs" aria-hidden="true">${this.figs(Math.round(same / 10))}</div>
                    <p class="rc-same"><b>${same}%</b> of ${who} in ${r.country} answered the same</p></li>`;
            }).join("");
            return `<div class="rc-person"><div class="rc-who">${portraitSVG(r, {size: 56})}<p><strong>${this.cast.name(r)}</strong><br>${r.country}</p></div>
                <ol class="rc-road">${stops}</ol>
                <p class="rc-sum">${this.cast.name(r)} gave the most common answer at <b>${typical} of ${counted}</b> stops. No one is entirely typical.</p></div>`;
        };
        const [w, m] = people, nw = this.cast.name(w), nmn = this.cast.name(m);
        const closing = `${nw} and ${nmn} are two young people from ${w.country}. They answered an interviewer’s questions about money,
            work, voting, family, leaving and the future. Their answers are only two out of thousands, but every one of those thousands has a story like theirs.`;
        this.root.html(`<p class="rc-closing">${closing}</p><div class="rc">${people.map(row).join("")}</div>
            <p class="note rc-note">Each row of ten figures is the share of 18–29s of the same gender in their country who gave the same answer
              (Arab Barometer Wave VIII, weighted; each figure ≈ 10%). The two of them were drawn at random with the survey weights: their
              story is real, but it is only two of thousands.</p>`);
    }
    setFocus() {}
}

// Chapter 6 without a bar chart: ten young people per country, coloured by their answer (each figure about 10%)
const PICTO_Q = {Q867A: {label: "Their life, compared with their parents’", ind: "life_better_parents"},
                 Q867B: {label: "Their children’s lives, compared with theirs", ind: "children_better"}};
const PICTO_ANS = [{k: "Better", cls: "pc-better"}, {k: "Same", cls: "pc-same"}, {k: "Worse", cls: "pc-worse"}];
class GenerationPictogram {
    constructor(id, data, cast, dispatcher) {
        this.root = d3.select("#" + id).attr("class", "pc");
        this.data = data; this.cast = cast; this.dispatcher = dispatcher;
        this.q = "Q867A"; this.state = null;
        const bar = this.root.append("div").attr("class", "pc-toggle").attr("role", "group").attr("aria-label", "Question");
        this.btns = bar.selectAll("button").data(Object.keys(PICTO_Q)).join("button").attr("type", "button").attr("class", "chip")
            .text(k => PICTO_Q[k].label).on("click", (e, k) => { this.q = k; this.draw(); });
        this.root.append("p").attr("class", "pc-key").html(PICTO_ANS.map(a => `<span class="pc-k ${a.cls}"><i></i>${a.k}</span>`).join(""));
        this.rows = this.root.append("div").attr("class", "pc-rows");
        this.root.append("p").attr("class", "note pc-note").text("Shares are rounded to whole figures (largest remainders), so each row always has ten people. Hover or focus a row for the exact percentages.");
    }
    // round three shares to ten figures that add up to ten
    tens(parts) {
        const raw = parts.map(p => (p.v || 0) / 10), base = raw.map(Math.floor);
        let left = 10 - base.reduce((a, b) => a + b, 0);
        raw.map((r, i) => [r - base[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { base[i]++; left--; } });
        return base;
    }
    fig(cls) {
        return `<svg class="pc-fig ${cls}" viewBox="0 0 6 9" aria-hidden="true" shape-rendering="crispEdges"><rect x="2" y="0" width="2" height="2"/>
            <rect x="1" y="3" width="4" height="4"/><rect x="1" y="7" width="1" height="2"/><rect x="4" y="7" width="1" height="2"/></svg>`;
    }
    draw() {
        this.btns.attr("aria-pressed", k => k === this.q ? "true" : "false");
        const rows = Array.from(d3.group(this.data.filter(d => d.group === "18-29" && d.question === this.q), d => d.country), ([country, r]) => {
            const parts = PICTO_ANS.map(a => ({...a, v: r.find(d => d.answer === a.k)?.share}));
            return {country, parts, n: r[0]?.n, better: parts[0].v || 0};
        }).sort((a, b) => b.better - a.better);
        const c = this.state?.country;
        const sel = this.rows.selectAll(".pc-row").data(rows, d => d.country).join("button").attr("type", "button").attr("class", "pc-row")
            .classed("is-focus", d => d.country === c)
            .attr("aria-label", d => `${d.country}: ${d.parts.map(p => `${p.k} ${p.v == null ? "no data" : Math.round(p.v) + "%"}`).join(", ")}`)
            .attr("title", d => d.parts.map(p => `${p.k}: ${p.v == null ? "no data" : p.v.toFixed(1) + "%"}`).join("   ") + `   (n = ${d.n})`)
            .on("click", (e, d) => this.dispatcher.call("focus", null, {country: d.country}))
            .html(d => {
                const t = this.tens(d.parts);
                return `<span class="pc-name">${d.country}</span><span class="pc-figs">${d.parts.map((p, i) => this.fig(p.cls).repeat(t[i])).join("")}</span>
                    <span class="pc-pct">${Math.round(d.parts[0].v || 0)}% better</span>`;
            });
        sel.order();
    }
    setFocus(state) { this.state = state; this.draw(); }
}

// Chapter 7's list of questions, chapter by chapter (from js/indicators.js)
function drawNotesQuestions(id) {
    const root = document.getElementById(id);
    if (!root) return;
    root.innerHTML = STORY_CHAPTERS.filter(c => c.n && c.n <= 6).map(c => {
        const qs = Object.values(INDICATORS).filter(d => d.chapter === c.key);
        const seen = new Set();
        const items = qs.filter(d => !seen.has(d.q) && seen.add(d.q)).map(d => `<li><code>${d.q}</code> ${d.text}</li>`).join("");
        return `<div class="nq"><p class="nq-h">Chapter ${c.n} · ${c.label}</p><ul>${items}</ul></div>`;
    }).join("") + `<p class="note">Shares are of people who answered (don’t know and refused left out), weighted with the survey weight (WT).
        The market and polling-station scenes add Q274A/B code 97 (no electricity or water at all), Q301B (will vote) and Q501D (volunteering).</p>`;
}
