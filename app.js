const bar = document.querySelector(".bar");
const onScroll = () => bar.classList.toggle("solid", scrollY > innerHeight * 0.6);
addEventListener("scroll", onScroll, {passive:true});
onScroll();

const items = [...document.querySelectorAll(".reveal")];
items.forEach((el, i) => {
  if (el.tagName === "LI") el.style.setProperty("--i", i % 3);
});
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add("in");
      io.unobserve(e.target);
    }
  }, {threshold: .15, rootMargin: "0px 0px -6% 0px"});
  items.forEach((el) => io.observe(el));
} else {
  items.forEach((el) => el.classList.add("in"));
}

const canHover = matchMedia("(hover: hover)");
const rows = [...document.querySelectorAll(".item")];
const set = (item, open) => {
  item.classList.toggle("open", open);
  item.querySelector(".row").setAttribute("aria-expanded", open);
};
rows.forEach((item) => {
  item.querySelector(".row").addEventListener("click", () => set(item, !item.classList.contains("open")));
  item.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse" && canHover.matches) set(item, true); });
  item.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && canHover.matches) set(item, false); });
});
