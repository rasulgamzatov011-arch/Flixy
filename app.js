const root = document.documentElement;
const motion = matchMedia("(prefers-reduced-motion: no-preference)");
const opening = document.querySelector(".opening");
const title = document.querySelector(".opening-title");
const dock = document.querySelector(".dock");
const dockBrand = document.querySelector(".dock-brand");
const wordmarkFrame = document.querySelector(".wordmark-frame");
const wordmark = document.querySelector(".wordmark");

let scrollFrame = 0;
let distance = 1;
let titleCenterY = 0;
let lastProgress = -1;

function clamp(value) {
  return Math.max(0, Math.min(1, value));
}

function renderDock() {
  scrollFrame = 0;
  const animate = motion.matches;
  const progress = animate ? clamp((scrollY - 3) / distance) : Number(scrollY > 37);
  if (progress === lastProgress) return;
  lastProgress = progress;

  const ready = progress >= 1;
  const actionable = progress > .34;
  const arrival = clamp((progress - .94) / .06);
  dock.classList.toggle("is-visible", progress > .08);
  dock.classList.toggle("is-ready", ready);
  dock.classList.toggle("is-actionable", actionable);
  dock.inert = !actionable;
  dockBrand.inert = !ready;
  dock.style.setProperty("--dock-alpha", clamp((progress - .1) / .46));
  dock.style.setProperty("--dock-title-alpha", arrival);
  dock.style.setProperty("--dock-action-alpha", clamp((progress - .25) / .53));

  if (!animate) return;
  title.style.setProperty("--hero-title-alpha", 1 - arrival);
  if (ready) return;

  const source = opening.getBoundingClientRect();
  const destination = dockBrand.getBoundingClientRect();
  const centerX = (source.left + source.right) / 2;
  const targetX = destination.left + destination.width / 2;
  const targetY = destination.top + destination.height / 2;
  const targetScale = destination.height / title.offsetHeight;
  const eased = 1 - (1 - progress) ** 2.15;
  const naturalY = source.top + titleCenterY;
  title.style.setProperty("--title-x", (targetX - centerX) * eased + "px");
  title.style.setProperty("--title-y", (targetY - naturalY) * eased + "px");
  title.style.setProperty("--title-scale", 1 + (targetScale - 1) * eased);
}

function requestDockFrame() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(renderDock);
}

function measure() {

  titleCenterY = parseFloat(getComputedStyle(title).top) + title.offsetHeight / 2;
  const destination = dockBrand.getBoundingClientRect();
  distance = Math.max(105, Math.min(300, (titleCenterY - destination.top - destination.height / 2) * 1.08));
  if (wordmark.offsetWidth) wordmark.style.setProperty("--word-scale", wordmarkFrame.clientWidth * .99 / wordmark.offsetWidth);
  lastProgress = -1;
  requestDockFrame();
}

function updateMotion() {
  root.classList.toggle("motion", motion.matches);
  measure();
}

updateMotion();
document.fonts?.ready.then(measure);
window.addEventListener("scroll", requestDockFrame, {passive:true});
window.addEventListener("resize", measure, {passive:true});
motion.addEventListener("change", updateMotion);

function prepareHeading(heading, byLetter) {
  const label = heading.innerText.replace(/\s+/g, " ").trim();
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode);

  let order = 0;
  function sequence(piece) {
    piece.classList.add("arrival-piece");
    piece.style.setProperty("--arrival-delay", Math.min(300, order * (byLetter ? 25 : 32)) + "ms");
    order += 1;
  }

  for (const text of textNodes) {
    const fragment = document.createDocumentFragment();
    for (const token of text.data.split(/(\s+)/)) {
      if (!token || /^\s+$/.test(token)) {
        fragment.append(token);
        continue;
      }
      const word = document.createElement("span");
      word.className = "arrival-word";
      if (byLetter) {
        for (const character of token) {
          const letter = document.createElement("span");
          letter.className = "arrival-letter";
          letter.textContent = character;
          sequence(letter);
          word.append(letter);
        }
      } else {
        sequence(word);
        word.textContent = token;
      }
      word.setAttribute("aria-hidden", "true");
      fragment.append(word);
    }
    text.replaceWith(fragment);
  }
  heading.setAttribute("aria-label", label);
  heading.classList.add("arrival-heading");
}

if ("IntersectionObserver" in window) {
  const arrivals = new IntersectionObserver((entries) => {
    for (const {target,isIntersecting} of entries) {
      if (!isIntersecting) continue;
      target.classList.add("in-view");
      arrivals.unobserve(target);
    }
  }, {threshold:.12});

  for (const heading of document.querySelectorAll("#idea-title, #how-title")) {
    prepareHeading(heading, heading.id === "how-title");
    arrivals.observe(heading);
  }
  for (const element of document.querySelectorAll(".story p, .story-field, .benefits li, #download-title, .platform")) {
    element.classList.add("arrival-block");
    arrivals.observe(element);
  }
  arrivals.observe(wordmarkFrame);
} else wordmarkFrame.classList.add("in-view");

const field = document.querySelector(".story-field");
const finePointer = matchMedia("(any-hover: hover) and (any-pointer: fine)");
let fieldFrame = 0;
let fieldPoint;

field.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse" || !motion.matches || !finePointer.matches) return;
  fieldPoint = {x:event.clientX,y:event.clientY};
  if (fieldFrame) return;
  fieldFrame = requestAnimationFrame(() => {
    fieldFrame = 0;
    const area = field.getBoundingClientRect();
    const x = clamp((fieldPoint.x - area.left) / area.width);
    const y = clamp((fieldPoint.y - area.top) / area.height);
    field.style.setProperty("--field-x", x * 100 + "%");
    field.style.setProperty("--field-y", y * 100 + "%");
    field.style.setProperty("--field-dx", (x - .5) * 22 + "px");
    field.style.setProperty("--field-dy", (y - .5) * 16 + "px");
    field.classList.add("is-active");
  });
}, {passive:true});

function resetField() {
  if (fieldFrame) cancelAnimationFrame(fieldFrame);
  fieldFrame = 0;
  field.classList.remove("is-active");
  field.style.removeProperty("--field-dx");
  field.style.removeProperty("--field-dy");
}

field.addEventListener("pointerleave", resetField);
motion.addEventListener("change", resetField);
finePointer.addEventListener("change", resetField);
