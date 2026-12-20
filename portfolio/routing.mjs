import { evaluate, clears } from "./lib/eval.mjs";

export const minuteBudget = 90;

// A threshold can clear the errors by sending the whole queue to people.
// Always evaluate mistakes and the time to review the queue together.
export function routingResult(threshold) {
  const batch = evaluate(threshold);
  const passes = clears(batch);
  let decision = "Passes sample";
  let advice = "Both checks pass. Test a fresh batch next.";
  if (batch.wrong > 0) {
    decision = "Hold";
    advice = "Raise the cutoff to catch misrouted messages.";
  } else if (!passes) {
    decision = "Over budget";
    advice = "Lower the cutoff to reduce review time.";
  }
  return { ...batch, decision, advice, passes };
}

export function routing(container, demoLink) {
  container.innerHTML = `
    <div class="card routing">
      <div class="row">
        <h3>100 sample messages</h3>
        <b class="routing-state"></b>
      </div>
      <div class="routing-grid" aria-hidden="true"></div>
      <dl>
        <div><dt>Correct</dt><dd class="routing-ok"></dd></div>
        <div><dt>Misrouted</dt><dd class="routing-wrong"></dd></div>
        <div><dt>To review</dt><dd class="routing-review"></dd></div>
      </dl>
      <label class="row" for="routing-min">Minimum AI score
        <span class="routing-score"></span>
      </label>
      <input id="routing-min" type="range" min="70" max="100" value="80" step="1">
      <div class="routing-options" role="group" aria-label="Try a cutoff">
        <button data-score="80">Try 80</button>
        <button data-score="92">Try 92</button>
        <button data-score="99">Try 99</button>
      </div>
      <div class="routing-result" role="status" aria-atomic="true">
        <div class="row"><strong>Review time</strong><span class="routing-time"></span></div>
        <p></p>
      </div>
    </div>`;
  const $ = (selector) => container.querySelector(selector);
  const grid = $(".routing-grid");
  const range = $("#routing-min");
  const presets = container.querySelectorAll("[data-score]");

  function update() {
    const threshold = Number(range.value);
    const batch = routingResult(threshold);
    if (demoLink)
      demoLink.hash = threshold === 80 ? "lab/eval" : "lab/eval/" + threshold;
    const status = $(".routing-state");
    status.textContent = batch.decision;
    status.classList.toggle("pass", batch.passes);
    $(".routing-score").textContent = threshold + " / 100";
    $(".routing-ok").textContent = batch.correct;
    $(".routing-wrong").textContent = batch.wrong;
    $(".routing-review").textContent = batch.review;
    $(".routing-time").textContent =
      batch.minutes + " / " + minuteBudget + " min";
    $(".routing-result p").textContent = batch.advice;
    range.setAttribute(
      "aria-valuetext",
      threshold +
        " out of 100. " +
        batch.correct +
        " correct, " +
        batch.wrong +
        " misrouted and " +
        batch.review +
        " for human review.",
    );
    for (const button of presets) {
      button.setAttribute(
        "aria-pressed",
        threshold === Number(button.dataset.score),
      );
    }
    // Group by outcome. Cell position carries no message identity or ordering.
    while (grid.childElementCount < batch.total) {
      grid.append(document.createElement("i"));
    }
    for (let i = 0; i < batch.total; i++) {
      grid.children[i].className =
        i < batch.correct ? "hit" : i < batch.auto ? "miss" : "manual";
    }
  }

  range.oninput = update;
  for (const button of presets) {
    button.onclick = () => {
      range.value = button.dataset.score;
      update();
    };
  }
  update();
}
