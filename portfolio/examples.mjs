import { routing } from "./routing.mjs";
import { roomedit } from "./roomedit.mjs";
import { sample } from "./lib/inventory.mjs";
import { cost, grade, threshold, money, rates, rating } from "./lib/market.mjs";
import { draftChecks } from "./lib/review.mjs";
import { schedule, deferrals, previewCut } from "./lib/plan.mjs";
import { example } from "./lib/example.mjs";
import { instrument } from "./instrument.mjs?v=6.3";

function quote(container, demo) {
  const car = grade(sample().cars).find((c) => c.vin === "DEMO-001");
  const budget = threshold(car) - car.price;
  container.innerHTML = `
    <div class="offer">
      <img class="car" alt="Illustration of the blue RAV4" src="./assets/rav4.svg">
      <div class="quote card">
        <div class="row"><div><small>2026 RAV4 XSE · Sample quote</small><strong id="total"></strong></div>
          <b id="rating"></b></div>
        <label for="fee" class="row">Dealer fees <output id="fees" for="fee"></output></label>
        <input type="range" id="fee" min="0" max="2000" step="1" value="0">
        <div class="row choices">
          <button data-price="0">No fees</button>
          <button data-price="${budget}">${money(budget)} limit</button>
          <button data-price="1000">Try $1,000</button>
        </div>
        <p id="result" role="status"></p>
      </div>
    </div>`;
  const $ = (s) => container.querySelector(s),
    input = $("#fee");
  const shortcuts = container.querySelectorAll("[data-price]");
  const render = () => {
    const fee = Number(input.value),
      margin = budget - fee;
    $("#total").textContent = money(cost(car) + fee);
    $("#fees").textContent = money(fee);
    input.setAttribute("aria-valuetext", money(fee));
    input.style.setProperty("--fill", (100 * fee) / input.max + "%");
    $("#rating").textContent = rates[rating(car, fee)];
    $("#rating").classList.toggle("lower", margin < 0);
    $("#result").textContent =
      margin < 0
        ? "Ask for " + money(-margin) + " off to get back to STEAL."
        : margin === 0
          ? "Right at the limit. One more dollar changes the rating."
          : money(margin) + " left in fees before the rating drops.";
    for (const b of shortcuts)
      b.setAttribute("aria-pressed", Number(b.dataset.price) === fee);
  };
  render();
  // The initial CTA opens the revealing example. An edit carries the chosen fee into the full app.
  function change() {
    render();
    demo.search = "?fees=" + input.value;
  }
  input.addEventListener("input", change);
  for (const b of shortcuts)
    b.onclick = () => {
      input.value = b.dataset.price;
      change();
    };
}

function draft(container) {
  const recipient = { name: "Maya Patel" };
  const initial = "Hi Ari, are you free for coffee [day]?";
  const corrected = "Hi Maya, are you free for coffee Thursday?";
  container.innerHTML = `<div class="card draft">
    <div class="person"><b>MP</b><div><small>Writing to</small><strong>Maya Patel</strong></div></div>
    <label for="draft">Message draft</label>
    <textarea id="draft" rows="2" maxlength="900" spellcheck="false" autocomplete="off"></textarea>
    <div class="alerts" role="status"></div>
    <button class="sample"></button><small>Fictional draft · Nothing saved or sent</small>
  </div>`;
  const area = container.querySelector("textarea"),
    warnings = container.querySelector(".alerts"),
    toggle = container.querySelector(".sample");
  const render = () => {
    const flags = draftChecks(area.value, recipient);
    warnings.replaceChildren();
    const messages = flags.length
      ? flags
      : [
          area.value.trim()
            ? "No warnings. Give it one last read."
            : "Write a greeting to start.",
        ];
    for (const msg of messages) {
      const line = document.createElement("p");
      line.textContent = msg;
      warnings.append(line);
    }
    warnings.classList.toggle("clean", !flags.length);
    toggle.textContent =
      area.value === initial ? "Apply sample fix" : "Restore original";
  };
  area.value = initial;
  area.oninput = render;
  toggle.onclick = () => {
    area.value = area.value === initial ? corrected : initial;
    render();
  };
  render();
}

function planner(container) {
  const items = example.mvpFeatures.map((f, i) => ({ ...f, selected: i < 4 }));
  const cuts = deferrals(items).map((option) => previewCut(items, option));
  container.innerHTML = `<div class="card planner"><small>Photo quotes · Sample brief</small>
    <div class="row"><strong id="pilot"></strong><b id="budget"></b></div>
    <div class="days" aria-hidden="true"></div>
    <p class="fixed">Keep the rate card and quote calculator.</p>
    <div class="cuts"></div><p class="impact" role="status"></p>
    </div>`;
  const $ = (s) => container.querySelector(s);
  let active = null;
  const options = cuts.map((cut) => {
    const button = document.createElement("button");
    $(".cuts").append(button);
    button.onclick = () => {
      active = active === cut ? null : cut;
      render();
    };
    return button;
  });
  function render() {
    const { days, balance } = schedule(active?.next ?? items);
    $("#pilot").textContent = "Pilot on day " + days.length;
    $("#budget").textContent =
      balance === 0 ? "On track" : -balance + " days over";
    $("#budget").classList.toggle("late", balance < 0);
    $(".days").replaceChildren(
      ...days.map((d, i) => {
        const el = document.createElement("span");
        el.dataset.feature = d.index;
        el.title = d.name;
        el.textContent = i + 1;
        return el;
      }),
    );
    options.forEach((b, i) => {
      b.setAttribute("aria-pressed", active === cuts[i]);
      b.textContent =
        (active === cuts[i] ? "Undo deferral of " : "Defer ") + cuts[i].title;
    });
    $(".impact").textContent =
      active?.impact ??
      "Each option saves two days. Which part of the experience do you want to test?";
  }
  render();
}
export const examples = {
  settle: instrument,
  guide: routing,
  roomedit,
  motorlist: quote,
  copilot: draft,
  planner,
};
