const root = document.documentElement;
const motion = matchMedia("(prefers-reduced-motion: no-preference)");
const opening = document.querySelector(".opening");
const title = document.querySelector(".opening-title");
const openingAction = document.querySelector(".opening-action");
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
  openingAction.inert = animate && progress >= .72;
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
  dockProgress = null;
  root.classList.toggle("motion", motion.matches);
  measure();
}

updateMotion();
document.fonts?.ready.then(measure);
window.addEventListener("scroll", requestDockFrame, {passive:true});
window.addEventListener("resize", measure, {passive:true});
motion.addEventListener("change", updateMotion);

function prepareHeading(heading) {
  const label = heading.innerText.replace(/\s+/g, " ").trim();
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode);

  let order = 0;
  for (const text of textNodes) {
    const fragment = document.createDocumentFragment();
    for (const token of text.data.split(/(\s+)/)) {
      if (!token || /^\s+$/.test(token)) {
        fragment.append(token);
        continue;
      }
      const word = document.createElement("span");
      word.className = "arrival-word";
      for (const character of token) {
        const letter = document.createElement("span");
        letter.className = "arrival-letter arrival-piece";
        letter.textContent = character;
        letter.style.setProperty("--arrival-delay", Math.min(215, order * 20) + "ms");
        order += 1;
        word.append(letter);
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

  const benefitsHeading = document.querySelector("#how-title");
  prepareHeading(benefitsHeading);
  arrivals.observe(benefitsHeading);
  for (const element of document.querySelectorAll(".story-copy, .story-field, .benefits li, #download-title, .platform")) {
    element.classList.add("arrival-block");
    arrivals.observe(element);
  }
  arrivals.observe(wordmarkFrame);
} else wordmarkFrame.classList.add("in-view");

const field = document.querySelector(".story-field");
const signalGrid = field.querySelector(".signal-grid");
const pixelLayer = signalGrid.querySelector(".signal-pixels");
const gridStyle = getComputedStyle(signalGrid);
const columns = Number(gridStyle.getPropertyValue("--grid-columns"));
const rows = Number(gridStyle.getPropertyValue("--grid-rows"));
const pixels = Array.from({length: columns * rows}, () => {
  const pixel = document.createElement("span");
  pixel.className = "signal-pixel";
  return pixel;
});
pixelLayer.append(...pixels);

const finePointer = matchMedia("(any-hover: hover) and (any-pointer: fine)");
const litPixels = new Map();
let fieldFrame = 0;
let fieldPoint;
let lastCell;
let contactId = null;

function lightCell(col, row, strength) {
  if (col < 0 || row < 0 || col >= columns || row >= rows) return;
  const pixel = pixels[row * columns + col];
  const previous = litPixels.get(pixel);
  const previousOpacity = previous ? Number(getComputedStyle(pixel).opacity) : 0;
  previous?.cancel();
  const animation = pixel.animate(
    [{opacity: Math.max(strength, previousOpacity)}, {opacity: 0}],
    {duration: 670, easing: "cubic-bezier(.2,.58,.34,1)"}
  );
  litPixels.set(pixel, animation);
  animation.onfinish = () => litPixels.delete(pixel);
}

function paintSignal() {
  fieldFrame = 0;
  const bounds = signalGrid.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  const col = Math.min(columns - 1, Math.floor(clamp((fieldPoint.x - bounds.left) / bounds.width) * columns));
  const row = Math.min(rows - 1, Math.floor(clamp((fieldPoint.y - bounds.top) / bounds.height) * rows));
  if (lastCell?.col === col && lastCell.row === row) return;

  if (lastCell) {
    const dx = col - lastCell.col;
    const dy = row - lastCell.row;
    const distance = Math.max(Math.abs(dx), Math.abs(dy));
    for (let step = 1; step < distance; step += 1) {
      lightCell(lastCell.col + Math.round(dx * step / distance), lastCell.row + Math.round(dy * step / distance), .48);
    }
  }
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      lightCell(col + dx, row + dy, .84 / (1 + 2 * (Math.abs(dx) + Math.abs(dy))));
    }
  }
  lastCell = {col, row};
}

function trackField(event) {
  fieldPoint = {x: event.clientX, y: event.clientY};
  if (!fieldFrame) fieldFrame = requestAnimationFrame(paintSignal);
}

function resetField() {
  if (fieldFrame) cancelAnimationFrame(fieldFrame);
  fieldFrame = 0;
  lastCell = undefined;
  const captured = contactId;
  contactId = null;
  if (captured !== null && signalGrid.hasPointerCapture(captured)) signalGrid.releasePointerCapture(captured);
}

signalGrid.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "mouse" || !event.isPrimary || !motion.matches) return;
  contactId = event.pointerId;
  signalGrid.setPointerCapture(contactId);
  trackField(event);
}, {passive: true});

function moveField(event) {
  if (!motion.matches) return;
  if (event.pointerType === "mouse" ? finePointer.matches : event.pointerId === contactId) trackField(event);
}

signalGrid.addEventListener("pointerenter", moveField, {passive: true});
signalGrid.addEventListener("pointermove", moveField, {passive: true});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  signalGrid.addEventListener(type, (event) => {
    if (event.pointerId === contactId) resetField();
  });
}
signalGrid.addEventListener("pointerleave", (event) => {
  if (event.pointerType === "mouse") resetField();
});

motion.addEventListener("change", () => {
  resetField();
  for (const animation of litPixels.values()) animation.cancel();
  litPixels.clear();
});
finePointer.addEventListener("change", resetField);
