const $ = id => document.getElementById(id);
const sample = $("sample");
const explanations = {
  "page-overflow": ["Page too wide", "The trail card has a fixed width of 510px. Let it fit its container."],
  "covered-control": ["Button blocked", "The notice intercepts clicks on Join walk. Move or remove the overlay."],
  "clipped-text": ["Meeting point cut off", "The paragraph hides text after 144px. Remove the width limit and allow wrapping."],
  "text-overlap": ["Date and time collide", "The time sits on top of Saturday. Put both labels back in the normal row."]
};
let fixed = false;
let frame;
function resize() {
  const width = Number($("width").value);
  const scale = Math.min(1, ($("desk").clientWidth - 36) / width);
  $("stage").style.width = width + "px";
  $("stage").style.transform = "scale(" + scale + ")";
  $("desk").style.height = Math.ceil(524 * scale) + 42 + "px";
  sample.width = String(width);
  document.querySelector("output").textContent = width + " px";
  for (const btn of document.querySelectorAll("[data-set]")) btn.setAttribute("aria-pressed", String(+btn.dataset.set === width));
  $("broken").setAttribute("aria-pressed", String(!fixed));
  $("fixed").setAttribute("aria-pressed", String(fixed));
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(check);
}
function check() {
  if (typeof sample.contentWindow.inspectLayout !== "function") return;
  const doc = sample.contentDocument;
  doc.documentElement.classList.toggle("fixed", fixed);
  const found = sample.contentWindow.inspectLayout();
  $("marks").replaceChildren();
  $("issues").replaceChildren();
  $("summary").textContent = found.length ? found.length + (found.length === 1 ? " finding" : " findings") : "All four checks passed";
  for (const f of found) {
    const [name,hint] = explanations[f.rule];
    const card = document.createElement("details");
    card.className = f.severity;
    const label = document.createElement("summary");
    label.textContent = name;
    const info = document.createElement("p");
    info.textContent = hint;
    const evidence = document.createElement("code");
    evidence.textContent = f.selector + " · " + f.detail;
    card.append(label,info,evidence);
    const mark = document.createElement("div");
    const r = f.rect;
    Object.assign(mark.style,{left:r.x+"px",top:r.y+"px",width:r.width+"px",height:r.height+"px"});
    mark.className = f.severity;
    card.ontoggle = () => mark.classList.toggle("active",card.open);
    card.open = f.rule === "page-overflow";
    $("issues").append(card);
    $("marks").append(mark);
  }
  if (!found.length) {
    const message = document.createElement("p");
    message.className = "success";
    message.textContent = fixed ? "The trail card now fits, the text can wrap, the labels share a row and the button is clickable. Try Join walk." : "The broken styles only apply at 480px and below. Select 480 to see the difference.";
    $("issues").append(message);
  }
}
sample.onload = resize;
$("width").oninput = resize;
for(const btn of document.querySelectorAll("[data-set]")) btn.onclick = () => {
  $("width").value = btn.dataset.set;
  resize();
};
$("broken").onclick = () => {fixed=false;resize()};
$("fixed").onclick = () => {fixed=true;resize()};
window.addEventListener("resize",resize);
resize();
