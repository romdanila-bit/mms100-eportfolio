const descriptions = {
  visuals: "Color, shape, and composition change what you notice first.",
  motion: "Movement gives a still composition a sense of timing and rhythm.",
  interaction: "Your choice changes the scene. Try switching back to see the difference.",
};

const stage = document.querySelector(".stage");
const note = document.querySelector("#mixer-note");
const controls = document.querySelector(".mixer-controls");
const buttons = controls.querySelectorAll("button");

for (const button of buttons) {
  button.addEventListener("click", () => {
    const mode = button.dataset.select;
    stage.dataset.mode = mode;
    note.textContent = descriptions[mode];

    for (const option of buttons) {
      option.setAttribute("aria-pressed", String(option === button));
    }
  });
}

controls.hidden = false;
