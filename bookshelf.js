const reader = document.querySelector(".reader");
const content = reader.querySelector(".reader-content");
let opener;

if (typeof reader.showModal === "function") {
  for (const book of document.querySelectorAll("a[data-book]")) {
    book.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const chapter = document.getElementById(`chapter-${book.dataset.book}`);
      if (!chapter) return;

      event.preventDefault();
      opener = book;
      content.replaceChildren(chapter.content.cloneNode(true));
      reader.setAttribute("aria-labelledby", content.querySelector("h2").id);
      reader.showModal();
      reader.scrollTop = 0;
    });
  }

  reader.querySelector(".close-reader").addEventListener("click", () => reader.close());
  reader.addEventListener("click", event => {
    if (event.target !== reader) return;
    const bounds = reader.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) reader.close();
  });
  reader.addEventListener("close", () => {
    content.replaceChildren();
    opener?.focus({ preventScroll: true });
  });

  content.addEventListener("click", event => {
    const selected = event.target.closest("button[data-player-src]");
    if (!selected || selected.getAttribute("aria-pressed") === "true") return;
    const player = document.getElementById(selected.getAttribute("aria-controls"));
    player.src = selected.dataset.playerSrc;
    for (const option of selected.parentElement.querySelectorAll("button[data-player-src]")) {
      option.setAttribute("aria-pressed", String(option === selected));
    }
  });
}
