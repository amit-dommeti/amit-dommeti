import { projects, architectureUrl } from "./projects.mjs?v=6.3";
import { examples } from "./examples.mjs?v=6.3";

const $ = (id) => document.getElementById(id);
const tabs = projects.map((p) => $("tab-" + p.id));
const demoBase = "https://amit-dommeti.github.io/";
let current, cleanup, copyTimer;

function render(index) {
  cleanup?.();
  current = index;
  const p = projects[index];
  const repo = "https://github.com/amit-dommeti/" + p.repo;
  document.body.dataset.project = p.id;
  document.title = p.name + " · Amit Dommeti · Product Lead";
  tabs.forEach((tab, i) => {
    tab.setAttribute("aria-selected", i === index);
    tab.tabIndex = i === index ? 0 : -1;
  });
  $("panel").setAttribute("aria-labelledby", tabs[index].id);
  $("category").textContent = p.name + "  /  " + p.category;
  $("question").innerHTML = p.question;
  $("storyText").textContent = p.story;
  $("full").href = demoBase + p.repo + "/" + p.demo;
  const music = p.id === "settle";
  $("film").hidden = $("lab").hidden = !music;
  $("study").textContent = music ? "Why wait?" : "Design decisions";
  $("method").textContent = music ? "How the model works" : "Case study";
  $("code").href = repo;
  $("progress").textContent = "0" + (index + 1) + " / 0" + projects.length;
  $("projectName").textContent = p.name + "  /  Design decision";
  $("decision").textContent = p.title;
  $("change").textContent = p.change;
  $("validation").textContent = p.validation;
  $("changes").href = repo + "/blob/main/CHANGELOG.md";
  $("architecture").href = architectureUrl(p);
  $("method").href = repo + "/blob/main/docs/" + p.notes;
  $("caption").textContent = p.caption;
  const version = music ? "?v=6.3" : p.id === "roomedit" ? "?v=3" : "";
  $("screen").src = "./assets/" + p.image + version;
  $("screen").alt = p.caption;
  $("openShot").href = music ? $("full").href : demoBase + p.repo + "/";
  $("copy").querySelector("span").textContent = "Copy link";
  $("exhibit").replaceChildren();
  cleanup = examples[p.id]($("exhibit"), $("full"));
}

function select(index, focus = false) {
  const next = (index + projects.length) % projects.length;
  if (next !== current) {
    history.pushState(null, "", "#" + projects[next].id);
    render(next);
  }
  if (focus) tabs[next].focus({ preventScroll: true });
}
function fromUrl() {
  const next = Math.max(
    0,
    projects.findIndex((p) => location.hash === "#" + p.id),
  );
  if (current !== next) render(next);
}
window.addEventListener("hashchange", fromUrl);
tabs.forEach((tab, i) => (tab.onclick = () => select(i)));
$("reset").onclick = () => render(current);
$("next").onclick = () => select(current + 1);
$("previous").onclick = () => select(current - 1);

$("study").onclick = () => {
  $("detail").focus({ preventScroll: true });
  $("detail").scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion:reduce)").matches
      ? "instant"
      : "smooth",
  });
};
$("about").onclick = () => $("bio").showModal();
for (const close of document.querySelectorAll(".close"))
  close.onclick = () => close.closest("dialog").close();

$("copy").onclick = async () => {
  // Only the project identifier is shared. A draft never belongs in a URL.
  const link = new URL("#" + projects[current].id, location.href).href;
  try {
    await navigator.clipboard.writeText(link);
    const text = $("copy").querySelector("span");
    text.textContent = "Copied!";
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => (text.textContent = "Copy link"), 1800);
  } catch {
    $("link").value = link;
    $("share").showModal();
    $("link").select();
  }
};

function present(on) {
  document.body.classList.toggle("presenting", on);
  $("present").setAttribute("aria-pressed", on);
  $("present").querySelector("span").textContent = on ? "Exit" : "Present";
  window.scrollTo(0, 0);
}
$("present").onclick = () =>
  present(!document.body.classList.contains("presenting"));
window.addEventListener("keydown", (e) => {
  if (
    e.altKey ||
    e.metaKey ||
    e.ctrlKey ||
    document.querySelector("dialog[open]")
  )
    return;
  const isPresenting = document.body.classList.contains("presenting");
  if (e.key === "Escape" && isPresenting) {
    present(false);
    return;
  }
  const onTab = tabs.includes(e.target);
  if (
    !onTab &&
    (!isPresenting ||
      e.target.matches("input,textarea,select,[contenteditable]"))
  )
    return;
  const next = {
    ArrowLeft: current - 1,
    ArrowRight: current + 1,
    Home: 0,
    End: projects.length - 1,
  }[e.key];
  if (Number.isInteger(next)) {
    e.preventDefault();
    select(next, true);
  }
});
fromUrl();
