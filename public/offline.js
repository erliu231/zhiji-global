const list = document.querySelector("section");
const search = document.querySelector("input");
let records = [];
try {
  records = JSON.parse(localStorage.getItem("zj:offline") || "[]");
} catch {}
function show() {
  list.replaceChildren();
  const term = search.value.trim().toLowerCase();
  for (const entry of records) {
    if (
      ![entry.title, entry.summary, entry.date, entry.kind, entry.note]
        .join(" ")
        .toLowerCase()
        .includes(term)
    )
      continue;
    const box = document.createElement("details");
    const title = document.createElement("summary");
    const meta = document.createElement("small");
    title.textContent = entry.title;
    meta.textContent = entry.date + " · " + entry.kind;
    title.append(meta);
    box.append(title);
    for (const text of [entry.summary, entry.note]) {
      if (!text) continue;
      const p = document.createElement("p");
      p.textContent = text;
      box.append(p);
    }
    list.append(box);
  }
  if (!list.childElementCount)
    list.textContent = records.length
      ? "没有匹配记录"
      : "请联网打开一次应用，以便保存最近的记录。";
}
show();
search.addEventListener("input", show);
window.addEventListener("online", () => location.reload());
