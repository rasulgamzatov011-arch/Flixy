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
let openingHeight = 0;
let flight = {x:0,y:0,scaleX:1,scaleY:1};
let dockProgress = null;
let dockLanded = false;
let lastProgress = -1;
let lastDockTime = 0;

function clamp(value) {
  return Math.max(0, Math.min(1, value));
}

function smoothstep(start, end, value) {
  const t = clamp((value - start) / (end - start));
  return t * t * (3 - 2 * t);
}

function renderDock(time) {
  scrollFrame = 0;
  const animate = motion.matches;
  const y = scrollY;
  if (dockLanded && y < distance - 19) dockLanded = false;
  const target = animate ? (dockLanded ? 1 : clamp((y - 3) / distance)) : Number(y > 37);
  const heroHasPassed = y > openingHeight;
  if (!animate || dockProgress === null || heroHasPassed || Math.abs(target - dockProgress) < .002) {
    dockProgress = target;
  } else {
    const elapsed = Math.min(time - lastDockTime, 32);
    dockProgress += (target - dockProgress) * (1 - Math.exp(-elapsed / 48));
    requestDockFrame();
  }
  lastDockTime = time;
  const progress = dockProgress;
  if (progress === lastProgress) return;
  lastProgress = progress;

  const settled = progress === 1;
  if (settled && animate) dockLanded = true;
  const actionable = progress >= .54;
  dock.classList.toggle("is-visible", progress > .09);
  dock.classList.toggle("is-ready", settled);
  dock.classList.toggle("is-actionable", actionable);
  dock.inert = !actionable;
  dockBrand.inert = !settled;
  dock.style.setProperty("--dock-alpha", smoothstep(.09, .64, progress));
  dock.style.setProperty("--dock-action-alpha", smoothstep(.24, .77, progress));

  if (!animate) return;
  opening.style.setProperty("--subtitle-alpha", 1 - smoothstep(.03, .72, progress));

  const eased = smoothstep(0, 1, progress);
  const lift = (distance + 3) * progress * (1 - eased);
  title.style.setProperty("--title-x", flight.x * eased + "px");
  title.style.setProperty("--title-y", flight.y * eased - lift + "px");
  title.style.setProperty("--title-scale-x", 1 + (flight.scaleX - 1) * eased);
  title.style.setProperty("--title-scale-y", 1 + (flight.scaleY - 1) * eased);
}

function requestDockFrame() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(renderDock);
}

function measure() {
  const titleStyle = getComputedStyle(title);
  const titleWidth = parseFloat(titleStyle.width) || title.offsetWidth;
  const titleHeight = parseFloat(titleStyle.height) || title.offsetHeight;
  const titleCenterY = parseFloat(titleStyle.top) + titleHeight / 2;
  const source = opening.getBoundingClientRect();
  openingHeight = source.height;
  const destination = dockBrand.getBoundingClientRect();
  flight = {
    x:destination.left + destination.width / 2 - (source.left + source.right) / 2,
    y:destination.top + destination.height / 2 - titleCenterY,
    scaleX:destination.width / titleWidth,
    scaleY:destination.height / titleHeight
  };
  distance = Math.max(130, Math.min(320, -flight.y * 1.13));
  if (wordmark.offsetWidth) {
    wordmark.style.setProperty("--word-scale", wordmarkFrame.clientWidth * 1.055 / wordmark.offsetWidth);
  }
  lastProgress = -1;
  requestDockFrame();
}


function updateMotion() {
  dockLanded = false;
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
    piece.style.setProperty("--arrival-delay", Math.min(215, order * (byLetter ? 20 : 25)) + "ms");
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
let contactId = null;

function trackField(event) {
  fieldPoint = {x:event.clientX, y:event.clientY};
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
}

function resetField() {
  if (fieldFrame) cancelAnimationFrame(fieldFrame);
  fieldFrame = 0;
  if (contactId !== null && field.hasPointerCapture(contactId)) field.releasePointerCapture(contactId);
  contactId = null;
  field.classList.remove("is-active");
  field.style.removeProperty("--field-dx");
  field.style.removeProperty("--field-dy");
}

field.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "mouse" || !event.isPrimary || !motion.matches) return;
  contactId = event.pointerId;
  field.setPointerCapture(contactId);
  trackField(event);
}, {passive:true});

field.addEventListener("pointermove", (event) => {
  if (!motion.matches) return;
  if (event.pointerType === "mouse" ? finePointer.matches : event.pointerId === contactId) trackField(event);
}, {passive:true});

field.addEventListener("pointerup", (event) => {
  if (event.pointerId === contactId) contactId = null;
});

field.addEventListener("pointercancel", (event) => {
  if (event.pointerId === contactId) resetField();
});

field.addEventListener("pointerleave", (event) => {
  if (event.pointerType === "mouse") resetField();
});

document.addEventListener("pointerdown", (event) => {
  if (event.pointerType !== "mouse" && !field.contains(event.target)) resetField();
}, {passive:true});

motion.addEventListener("change", resetField);
finePointer.addEventListener("change", resetField);
