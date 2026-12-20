import chairs from "./lib/chairs.mjs";
import lamps from "./lib/lamps.mjs";

const items = new Map([...chairs, ...lamps].map((p) => [p.id, p]));
const budget = 30000; // US cents
const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const money = (cents) => usd.format(cents / 100);

function piece(id, category) {
  const item = items.get(id);
  if (item?.category !== category) throw Error("Unknown " + category);
  return {
    ...item,
    image: "./assets/" + item.id + ".webp",
    cents: Math.round(item.price * 100),
  };
}

// Use one pair of records for the scene, the selected items and the subtotal.
export function readingNook(chairId = "chair-4", lampId = "lamp-4") {
  const chair = piece(chairId, "chair");
  const lamp = piece(lampId, "lamp");
  const subtotal = chair.cents + lamp.cents;
  return { chair, lamp, subtotal, remaining: budget - subtotal };
}

export function roomedit(container) {
  container.innerHTML = `
    <div class="nook">
      <div class="nook-scene">
        <img class="nook-lamp" alt="">
        <img class="nook-chair" alt="">
        <button type="button" class="nook-compare">Before</button>
      </div>
      <div class="nook-list"></div>
      <div class="nook-total" role="status" aria-atomic="true">
        <div><small>US price snapshot</small><strong></strong></div>
        <span></span>
      </div>
    </div>`;
  const find = (selector) => container.querySelector(selector);
  const compare = find(".nook-compare");
  const scene = find(".nook-scene");
  let selected = readingNook();

  function showEmpty(empty) {
    scene.classList.toggle("empty", empty);
    compare.textContent = empty ? "After" : "Before";
    compare.setAttribute(
      "aria-label",
      empty
        ? "After · Show the selected pieces"
        : "Before · Show the empty room",
    );
  }
  compare.onclick = () => showEmpty(!scene.classList.contains("empty"));

  function picker(category, options) {
    const row = document.createElement("div");
    row.className = "nook-choice";
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", "Choose a " + category);
    row.innerHTML = "<div><strong></strong><span></span></div>";
    const buttons = options.map(({ id }) => {
      const item = piece(id, category);
      const button = document.createElement("button");
      button.type = "button";
      button.title = item.name + " · " + money(item.cents);
      button.setAttribute("aria-label", button.title);
      const thumbnail = document.createElement("img");
      thumbnail.src = item.image;
      thumbnail.alt = "";
      button.append(thumbnail);
      row.append(button);
      button.onclick = () => {
        const ids = {
          chair: selected.chair.id,
          lamp: selected.lamp.id,
          [category]: id,
        };
        selected = readingNook(ids.chair, ids.lamp);
        render();
      };
      return button;
    });
    find(".nook-list").append(row);
    return (item) => {
      row.querySelector("strong").textContent = item.name;
      row.querySelector("span").textContent = money(item.cents);
      const image = find(".nook-" + category);
      // The chair sits closer to the viewer. Scale within each category only.
      image.style.setProperty("--item-height", item.height);
      image.src = item.image;
      image.alt = "Illustration of " + item.name;
      buttons.forEach((button, index) => {
        button.setAttribute("aria-pressed", options[index].id === item.id);
      });
    };
  }

  const setChair = picker("chair", chairs);
  const setLamp = picker("lamp", lamps);
  function render() {
    const { chair, lamp, subtotal, remaining } = selected;
    showEmpty(false);
    setChair(chair);
    setLamp(lamp);
    find(".nook-total strong").textContent = money(subtotal) + " of $300";
    const status = find(".nook-total span");
    status.classList.toggle("over", remaining < 0);
    status.textContent =
      remaining === 0
        ? "On budget"
        : money(Math.abs(remaining)) + (remaining < 0 ? " over" : " left");
  }
  render();
}
