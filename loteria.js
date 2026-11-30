const board = document.querySelector(".board");
const profileChoice = board.querySelector("#profile-choose");
const profileCheck = board.querySelector("#profile-check");
const profileQuestion = profileCheck.querySelector("h2");
const profileButtons = [...profileChoice.querySelectorAll("[data-profile]")];
const profileError = profileCheck.querySelector(".storage-error");
const game = board.querySelector(".game-panel");
const welcome = game.querySelector(".welcome");
const score = game.querySelector(".found-count");
const scoreNumber = score.querySelector("strong");
const scoreSuffix = score.querySelector("span");
const editToggle = game.querySelector(".edit-toggle");
const gameError = game.querySelector(".storage-error");
const tileGrid = game.querySelector(".tiles");
const profileKey = "cordoba-2027:perfil";

const dialog = document.querySelector(".tile-dialog");
const form = dialog.querySelector(".tile-form");
const heading = dialog.querySelector("#dialog-title");
const field = dialog.querySelector(".clue-field");
const clue = dialog.querySelector("#clue");
const options = dialog.querySelector(".person-options");
const people = [...options.querySelectorAll("button")];
const confirm = dialog.querySelector(".confirm-tile");
const error = dialog.querySelector(".storage-error");
const tiles = [...tileGrid.querySelectorAll("button")];
const storagePrefix = "cordoba-2027:casillero:";
const holdDuration = 2000;

let activeNumber;
let selectedPerson;
let pendingProfile;
let currentProfile;

function readProfile() {
  try {
    const profile = localStorage.getItem(profileKey);
    return profileButtons.find((button) => button.dataset.profile === profile)?.dataset.profile;
  } catch {
    return undefined;
  }
}

function showBoard(profile) {
  currentProfile = profile;
  welcome.textContent = `Hola ${profile}`;
  board.removeAttribute("data-intro");
  board.dataset.profileStep = "game";
  profileChoice.hidden = true;
  profileCheck.hidden = true;
  updateScore();
  game.hidden = false;
}

function showProfileChoice() {
  pendingProfile = undefined;
  board.dataset.profileStep = "choose";
  profileCheck.hidden = true;
  game.hidden = true;
  profileChoice.hidden = false;
  profileChoice.querySelector("h2").focus({ preventScroll: true });
}

function updateScore() {
  const count = tiles.filter((button) => button.dataset.owner === currentProfile).length;
  scoreNumber.textContent = count;
  scoreSuffix.textContent = count === 1 ? "objeto" : "objetos";
}

function setEditing(editing) {
  game.toggleAttribute("data-editing", editing);
  editToggle.setAttribute("aria-pressed", String(editing));
}

for (const button of profileButtons) {
  button.addEventListener("click", () => {
    pendingProfile = button.dataset.profile;
    profileQuestion.textContent = `¿Sos ${pendingProfile}?`;
    board.removeAttribute("data-intro");
    board.dataset.profileStep = "confirm";
    profileError.hidden = true;
    profileChoice.hidden = true;
    profileCheck.hidden = false;
    profileQuestion.focus({ preventScroll: true });
  });
}

profileCheck.querySelector("#profile-reject").addEventListener("click", showProfileChoice);

profileCheck.querySelector("#profile-accept").addEventListener("click", () => {
  if (!pendingProfile) return;
  try {
    localStorage.setItem(profileKey, pendingProfile);
  } catch {
    profileError.hidden = false;
    return;
  }
  showBoard(pendingProfile);
  pendingProfile = undefined;
  welcome.focus({ preventScroll: true });
});

game.querySelector(".profile-back").addEventListener("click", () => {
  try {
    localStorage.removeItem(profileKey);
  } catch {
    gameError.textContent = "No se pudo volver a elegir el perfil. Volvé a intentar.";
    gameError.hidden = false;
    return;
  }
  gameError.hidden = true;
  currentProfile = undefined;
  setEditing(false);
  showProfileChoice();
});

editToggle.addEventListener("click", () => setEditing(!game.hasAttribute("data-editing")));

function readTile(number) {
  try {
    const tile = JSON.parse(localStorage.getItem(storagePrefix + number));
    return typeof tile?.clue === "string" && tile.clue.trim() ? tile : null;
  } catch {
    return null;
  }
}

function renderTile(button, number) {
  const tile = readTile(number);
  const owner = people.find((person) => person.dataset.person === tile?.owner)?.dataset.person;
  const pending = Boolean(tile) && !owner;
  button.toggleAttribute("data-pending", pending);
  button.dataset.owner = owner ?? "";
  button.textContent = owner?.[0] ?? number;
  const details = tile ? `: ${tile.clue}` : "";
  const status = owner ? `, encontrado por ${owner}` : pending ? ", pendiente de asignar" : "";
  button.setAttribute("aria-label", `Casillero ${number}${details}${status}`);
  if (owner) {
    button.setAttribute("aria-describedby", "tile-hold-help");
  } else {
    button.removeAttribute("aria-describedby");
  }
}

function renderSelection(foundBy) {
  options.dataset.selected = selectedPerson ?? "";
  for (const person of people) {
    const chosen = person.dataset.person === selectedPerson;
    person.inert = Boolean(selectedPerson) && !chosen;
    person.setAttribute("aria-pressed", String(person.dataset.person === (selectedPerson ?? foundBy)));
  }
}

function openTile(number) {
  const tile = readTile(number);
  const editing = game.hasAttribute("data-editing");
  const assigning = Boolean(tile) && !editing;
  activeNumber = number;
  selectedPerson = null;
  dialog.dataset.mode = assigning ? "assign" : editing ? "edit" : "create";
  heading.textContent = assigning ? tile.clue : editing ? "Editar pista" : "Que hay\nque encontrar?";
  field.hidden = assigning;
  clue.value = editing ? tile?.clue ?? "" : "";
  options.hidden = !assigning;
  renderSelection(tile?.owner);
  confirm.hidden = true;
  error.hidden = true;
  dialog.showModal();
}

function clearWinner(button, number, expectedOwner) {
  const tile = readTile(number);
  if (tile?.owner !== expectedOwner) return;

  try {
    localStorage.setItem(storagePrefix + number, JSON.stringify({ clue: tile.clue }));
  } catch {
    gameError.textContent = "No se pudo quitar al ganador. Volvé a intentar.";
    gameError.hidden = false;
    return;
  }

  gameError.hidden = true;
  renderTile(button, number);
  updateScore();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    button.animate([
      { opacity: 0.55, transform: "scale(0.92)" },
      { opacity: 1, transform: "scale(1)" }
    ], { duration: 450, easing: "cubic-bezier(0.33, 0.12, 0.28, 1)" });
  }
}

function bindTile(button, number) {
  let timer;
  let pointerStart;
  let held = false;

  function cancelHold() {
    clearTimeout(timer);
    timer = undefined;
    pointerStart = undefined;
    button.removeAttribute("data-holding");
  }

  function startHold() {
    const owner = button.dataset.owner;
    if (!owner || game.hasAttribute("data-editing")) return;

    button.setAttribute("data-holding", "");
    timer = setTimeout(() => {
      cancelHold();
      held = true;
      if (!game.hidden && !game.hasAttribute("data-editing") && !dialog.open) {
        clearWinner(button, number, owner);
      }
    }, holdDuration);
  }

  button.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    cancelHold();
    held = false;
    pointerStart = event;
    startHold();
  });

  button.addEventListener("pointermove", (event) => {
    if (event.pointerId === pointerStart?.pointerId &&
        Math.hypot(event.clientX - pointerStart.clientX, event.clientY - pointerStart.clientY) > 12) {
      cancelHold();
    }
  });

  for (const type of ["pointerup", "pointercancel", "pointerleave", "lostpointercapture"]) {
    button.addEventListener(type, (event) => {
      if (event.pointerId === pointerStart?.pointerId) cancelHold();
    });
  }

  button.addEventListener("contextmenu", (event) => {
    if (timer !== undefined || held) event.preventDefault();
  });

  button.addEventListener("keydown", (event) => {
    if (event.repeat) return;
    if (event.key === " " || event.key === "Enter") {
      cancelHold();
      held = false;
      if (event.key === " ") startHold();
    }
  });

  button.addEventListener("keyup", (event) => {
    if (event.key === " ") cancelHold();
  });
  button.addEventListener("blur", cancelHold);
  document.addEventListener("visibilitychange", cancelHold);

  button.addEventListener("click", () => {
    cancelHold();
    if (held) {
      held = false;
      return;
    }
    openTile(number);
  });
}

tileGrid.style.setProperty("--hold-duration", `${holdDuration}ms`);
tiles.forEach((button, index) => {
  const number = index + 1;
  button.style.setProperty("--tile-index", index);
  renderTile(button, number);
  bindTile(button, number);
});

clue.addEventListener("input", () => {
  confirm.hidden = !clue.value.trim();
  error.hidden = true;
});

for (const person of people) {
  person.addEventListener("click", () => {
    const tile = readTile(activeNumber);
    selectedPerson = selectedPerson === person.dataset.person ? null : person.dataset.person;
    renderSelection(tile?.owner);
    confirm.hidden = !selectedPerson;
    error.hidden = true;
  });
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (confirm.hidden) return;

  const current = readTile(activeNumber);
  const assigning = dialog.dataset.mode === "assign";
  const tile = {
    clue: assigning ? current?.clue ?? heading.textContent : clue.value.trim(),
    owner: assigning ? selectedPerson : current?.owner
  };

  try {
    localStorage.setItem(storagePrefix + activeNumber, JSON.stringify(tile));
  } catch {
    error.hidden = false;
    return;
  }

  renderTile(tiles[activeNumber - 1], activeNumber);
  updateScore();
  dialog.close();
});

dialog.querySelector(".close-dialog").addEventListener("click", () => dialog.close());

dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

window.addEventListener("storage", (event) => {
  if (event.key === null || event.key.startsWith(storagePrefix)) {
    tiles.forEach((button, index) => renderTile(button, index + 1));
    updateScore();
  }
});

const savedProfile = readProfile();
if (savedProfile) showBoard(savedProfile);
