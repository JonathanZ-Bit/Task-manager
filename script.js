const todayIso = new Date().toISOString().slice(0, 10);
const taskCompletionReward = 10;

const seedTasks = [
  {
    id: crypto.randomUUID(),
    title: "Review the weekly project list",
    due: todayIso,
    priority: "important",
    completed: false,
    createdAt: Date.now() - 300000,
  },
  {
    id: crypto.randomUUID(),
    title: "Send invoice follow-ups",
    due: getOffsetDate(-1),
    priority: "normal",
    completed: false,
    createdAt: Date.now() - 200000,
  },
  {
    id: crypto.randomUUID(),
    title: "Block focus time for deep work",
    due: getOffsetDate(1),
    priority: "important",
    completed: false,
    createdAt: Date.now() - 100000,
  },
];

const difficultySettings = {
  easy: {
    label: "Easy",
    reward: 20,
    memoryPairs: 4,
    patternLength: 3,
    patternSpeed: 760,
    trailCount: 5,
    shapeChoices: 8,
    shapeRounds: 4,
  },
  medium: {
    label: "Medium",
    reward: 35,
    memoryPairs: 6,
    patternLength: 5,
    patternSpeed: 640,
    trailCount: 7,
    shapeChoices: 12,
    shapeRounds: 6,
  },
  hard: {
    label: "Hard",
    reward: 55,
    memoryPairs: 8,
    patternLength: 7,
    patternSpeed: 520,
    trailCount: 9,
    shapeChoices: 16,
    shapeRounds: 8,
  },
};

const gameCatalog = [
  {
    id: "memory",
    name: "Memory Sprint",
    icon: "M",
    cost: 0,
    description: "Match every pair to bank focus points for the next task.",
    build: buildMemoryGame,
  },
  {
    id: "pattern",
    name: "Pattern Parade",
    icon: "P",
    cost: 50,
    description: "Watch the color path, then repeat it from memory.",
    build: buildPatternGame,
  },
  {
    id: "trail",
    name: "Number Trail",
    icon: "N",
    cost: 75,
    description: "Tap the numbers in order and keep your momentum clean.",
    build: buildNumberTrailGame,
  },
  {
    id: "shapes",
    name: "Shape Finder",
    icon: "S",
    cost: 90,
    description: "Match shapes and colors across quick visual rounds.",
    build: buildShapeFinderGame,
  },
];

const shopPerks = [
  {
    id: "pointBooster",
    name: "Point Booster",
    cost: 120,
    description: "+10 focus points on every minigame win.",
  },
  {
    id: "calmTheme",
    name: "Calm Theme",
    cost: 80,
    description: "A softer workspace theme for long focus sessions.",
  },
];

const patternColors = [
  { id: "blue", label: "Blue" },
  { id: "green", label: "Green" },
  { id: "amber", label: "Amber" },
  { id: "rose", label: "Rose" },
];

const shapeOptions = [
  { id: "circle", label: "Circle" },
  { id: "square", label: "Square" },
  { id: "triangle", label: "Triangle" },
  { id: "diamond", label: "Diamond" },
];

const toneOptions = [
  { id: "blue", label: "Blue" },
  { id: "green", label: "Green" },
  { id: "amber", label: "Amber" },
  { id: "rose", label: "Rose" },
];

const shapeCombos = shapeOptions.flatMap((shape) =>
  toneOptions.map((tone) => ({
    id: `${tone.id}-${shape.id}`,
    label: `${tone.label} ${shape.label}`,
    shape: shape.id,
    tone: tone.id,
  })),
);

let tasks = readStorage("momentumTasks", null) || seedTasks;
let stats = normalizeStats(readStorage("momentumStats", null));
let store = normalizeStore(readStorage("momentumStore", null));
let currentFilter = "all";
let firstPick = null;
let lockBoard = false;
let currentRound = { timeouts: [] };
let gameWonThisRound = false;

const elements = {
  addTaskButton: document.querySelector("#add-task-button"),
  rewardCenterButton: document.querySelector("#reward-center-button"),
  taskForm: document.querySelector("#task-form"),
  taskTitle: document.querySelector("#task-title"),
  taskDate: document.querySelector("#task-date"),
  taskPriority: document.querySelector("#task-priority"),
  taskList: document.querySelector("#task-list"),
  sectionTitle: document.querySelector("#task-section-title"),
  sectionSubtitle: document.querySelector("#task-section-subtitle"),
  focusMessage: document.querySelector("#focus-message"),
  completionRate: document.querySelector("#completion-rate"),
  progressFill: document.querySelector("#progress-fill"),
  completedCount: document.querySelector("#completed-count"),
  rewardCount: document.querySelector("#reward-count"),
  pointsValue: document.querySelector("#points-value"),
  modalPointsValue: document.querySelector("#modal-points-value"),
  gameModal: document.querySelector("#game-modal"),
  gameTitle: document.querySelector("#game-title"),
  gameCopy: document.querySelector("#game-copy"),
  gameArea: document.querySelector("#game-area"),
  gamePicker: document.querySelector("#game-picker"),
  gameDifficulty: document.querySelector("#game-difficulty"),
  shopList: document.querySelector("#shop-list"),
  gameStatus: document.querySelector("#game-status"),
  newGame: document.querySelector("#new-game"),
  navTabs: document.querySelectorAll(".nav-tab"),
};

elements.addTaskButton.addEventListener("click", () => {
  elements.taskForm.classList.toggle("open");
  elements.taskTitle.focus();
});

elements.rewardCenterButton.addEventListener("click", () => {
  openGame(store.activeGame);
});

elements.taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = elements.taskTitle.value.trim();

  if (!title) return;

  tasks.unshift({
    id: crypto.randomUUID(),
    title,
    due: elements.taskDate.value,
    priority: elements.taskPriority.value,
    completed: false,
    createdAt: Date.now(),
  });

  elements.taskForm.reset();
  elements.taskForm.classList.remove("open");
  saveAndRender();
});

elements.navTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    currentFilter = tab.dataset.filter;
    elements.navTabs.forEach((button) => button.classList.toggle("active", button === tab));
    renderTasks();
  });
});

elements.taskList.addEventListener("click", (event) => {
  const completeButton = event.target.closest("[data-complete]");
  const deleteButton = event.target.closest("[data-delete]");

  if (completeButton) {
    completeButton.disabled = true;
    completeTask(completeButton.dataset.complete);
    return;
  }

  if (deleteButton) {
    deleteButton.disabled = true;
    tasks = tasks.filter((task) => task.id !== deleteButton.dataset.delete);
    saveAndRender();
  }
});

document.querySelectorAll("[data-close-modal]").forEach((control) => {
  control.addEventListener("click", closeGame);
});

elements.gameDifficulty.addEventListener("change", () => {
  store.difficulty = elements.gameDifficulty.value;
  saveStore();
  startGame();
});

elements.gamePicker.addEventListener("click", (event) => {
  const gameButton = event.target.closest("[data-select-game]");
  if (!gameButton || gameButton.disabled) return;

  selectGame(gameButton.dataset.selectGame);
});

elements.shopList.addEventListener("click", (event) => {
  const buyButton = event.target.closest("[data-buy]");
  if (!buyButton || buyButton.disabled) return;

  purchaseShopEntry(buyButton.dataset.buy);
});

elements.newGame.addEventListener("click", startGame);

function getOffsetDate(offset) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
}

function readStorage(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
}

function normalizeStats(value) {
  return {
    completed: Number(value?.completed) || 0,
    rewards: Number(value?.rewards) || 0,
    points: Number(value?.points) || 0,
  };
}

function normalizeStore(value) {
  const unlockedGames = Array.isArray(value?.unlockedGames)
    ? value.unlockedGames.filter((id) => gameCatalog.some((game) => game.id === id))
    : ["memory"];
  const purchasedItems = Array.isArray(value?.purchasedItems)
    ? value.purchasedItems.filter((id) => shopPerks.some((perk) => perk.id === id))
    : [];
  const difficulty = difficultySettings[value?.difficulty] ? value.difficulty : "easy";
  const activeGame = unlockedGames.includes(value?.activeGame) ? value.activeGame : "memory";

  return {
    unlockedGames: [...new Set(["memory", ...unlockedGames])],
    purchasedItems: [...new Set(purchasedItems)],
    difficulty,
    activeGame,
  };
}

function isOverdue(task) {
  return task.due && task.due < todayIso && !task.completed;
}

function visibleTasks() {
  return tasks
    .filter((task) => !task.completed)
    .filter((task) => {
      if (currentFilter === "important") return task.priority === "important";
      if (currentFilter === "overdue") return isOverdue(task);
      return true;
    })
    .sort((a, b) => {
      const aOverdue = Number(isOverdue(a));
      const bOverdue = Number(isOverdue(b));
      const aImportant = Number(a.priority === "important");
      const bImportant = Number(b.priority === "important");
      return bOverdue - aOverdue || bImportant - aImportant || (a.due || "").localeCompare(b.due || "");
    });
}

function renderTasks() {
  const list = visibleTasks();
  const labels = {
    all: ["Tasks that need to be done", "Overdue and important work rises to the top."],
    important: ["Important tasks", "Protect the work with the highest impact."],
    overdue: ["Overdue tasks", "Clear friction by finishing or deleting stale work."],
  };

  elements.sectionTitle.textContent = labels[currentFilter][0];
  elements.sectionSubtitle.textContent = labels[currentFilter][1];

  if (!list.length) {
    elements.taskList.innerHTML = `<div class="empty-state">No tasks here. Nice and clean.</div>`;
    updateFocusMessage();
    updateStats();
    return;
  }

  elements.taskList.innerHTML = list.map(renderTaskCard).join("");
  updateFocusMessage();
  updateStats();
}

function renderTaskCard(task) {
  const overdue = isOverdue(task);
  const dueLabel = task.due ? `Due ${formatDate(task.due)}` : "No due date";
  const priority = task.priority === "important" ? `<span class="pill important">Important</span>` : "";
  const late = overdue ? `<span class="pill overdue">Overdue</span>` : "";

  return `
    <article class="task-card ${task.priority === "important" ? "important" : ""} ${overdue ? "overdue" : ""}">
        <button class="complete-button" type="button" data-complete="${task.id}" aria-label="Complete ${escapeHtml(task.title)}">Done</button>
      <div>
        <p class="task-title">${escapeHtml(task.title)}</p>
        <div class="task-meta">
          <span class="pill">${dueLabel}</span>
          ${priority}
          ${late}
        </div>
      </div>
      <div class="task-actions">
        <button class="delete-button" type="button" data-delete="${task.id}" aria-label="Delete ${escapeHtml(task.title)}">x</button>
      </div>
    </article>
  `;
}

function completeTask(id) {
  const task = tasks.find((item) => item.id === id);
  if (!task || task.completed) return;

  task.completed = true;
  stats.completed += 1;
  stats.rewards += 1;
  stats.points += taskCompletionReward;
  saveAndRender();
  requestAnimationFrame(() => {
    openGame(store.activeGame);
    elements.gameStatus.textContent = `+${taskCompletionReward} task points saved. Win this round for ${getRoundReward()} more.`;
  });
}

function updateFocusMessage() {
  const overdue = tasks.filter(isOverdue);
  const important = tasks.filter((task) => !task.completed && task.priority === "important");

  if (overdue.length) {
    elements.focusMessage.textContent = `Start with "${overdue[0].title}" to remove an overdue drag.`;
    return;
  }

  if (important.length) {
    elements.focusMessage.textContent = `Protect your attention: "${important[0].title}" has the highest payoff.`;
    return;
  }

  const next = tasks.find((task) => !task.completed);
  elements.focusMessage.textContent = next
    ? `One clear finish line: "${next.title}".`
    : "All clear. Add the next meaningful thing when you are ready.";
}

function updateStats() {
  const total = tasks.length;
  const complete = tasks.filter((task) => task.completed).length;
  const rate = total ? Math.round((complete / total) * 100) : 0;

  elements.completionRate.textContent = `${rate}%`;
  elements.progressFill.style.width = `${rate}%`;
  elements.completedCount.textContent = stats.completed;
  elements.rewardCount.textContent = stats.rewards;
  elements.pointsValue.textContent = stats.points;
  elements.modalPointsValue.textContent = stats.points;
}

function openGame(gameId = store.activeGame) {
  if (isGameUnlocked(gameId)) {
    store.activeGame = gameId;
  }

  if (!isGameUnlocked(store.activeGame)) {
    store.activeGame = "memory";
  }

  elements.gameDifficulty.value = store.difficulty;
  saveStore();
  renderRewardCenter();
  startGame();
  elements.gameModal.classList.add("open");
  elements.gameModal.setAttribute("aria-hidden", "false");
}

function closeGame() {
  clearRoundTimers();
  elements.gameModal.classList.remove("open");
  elements.gameModal.setAttribute("aria-hidden", "true");
}

function renderRewardCenter() {
  renderGamePicker();
  renderShop();
  updateStats();
}

function renderGamePicker() {
  elements.gamePicker.innerHTML = gameCatalog
    .map((game) => {
      const unlocked = isGameUnlocked(game.id);
      const active = store.activeGame === game.id;
      const stateLabel = unlocked ? (active ? "Active" : "Play") : `${game.cost} pts`;

      return `
        <button
          class="game-card ${active ? "active" : ""} ${unlocked ? "" : "locked"}"
          type="button"
          data-select-game="${game.id}"
          ${unlocked ? "" : "disabled"}
        >
          <span class="game-icon" aria-hidden="true">${game.icon}</span>
          <strong>${escapeHtml(game.name)}</strong>
          <small>${stateLabel}</small>
        </button>
      `;
    })
    .join("");
}

function renderShop() {
  const entries = getShopEntries();

  elements.shopList.innerHTML = entries
    .map((entry) => {
      const canBuy = !entry.owned && stats.points >= entry.cost;
      const buttonLabel = entry.owned ? "Owned" : `Buy ${entry.cost}`;

      return `
        <article class="shop-item ${entry.owned ? "owned" : ""}">
          <div>
            <strong>${escapeHtml(entry.name)}</strong>
            <p>${escapeHtml(entry.description)}</p>
          </div>
          <button class="shop-buy" type="button" data-buy="${entry.id}" ${canBuy ? "" : "disabled"}>
            ${buttonLabel}
          </button>
        </article>
      `;
    })
    .join("");
}

function getShopEntries() {
  const gameUnlocks = gameCatalog
    .filter((game) => game.cost > 0)
    .map((game) => ({
      id: `game:${game.id}`,
      target: game.id,
      type: "game",
      name: game.name,
      description: `Unlock ${game.name}.`,
      cost: game.cost,
      owned: isGameUnlocked(game.id),
    }));

  const perks = shopPerks.map((perk) => ({
    id: `perk:${perk.id}`,
    target: perk.id,
    type: "perk",
    name: perk.name,
    description: perk.description,
    cost: perk.cost,
    owned: hasPerk(perk.id),
  }));

  return [...gameUnlocks, ...perks];
}

function purchaseShopEntry(entryId) {
  const entry = getShopEntries().find((item) => item.id === entryId);
  if (!entry || entry.owned || stats.points < entry.cost) return;

  stats.points -= entry.cost;

  if (entry.type === "game") {
    store.unlockedGames = [...new Set([...store.unlockedGames, entry.target])];
    store.activeGame = entry.target;
  } else {
    store.purchasedItems = [...new Set([...store.purchasedItems, entry.target])];
  }

  saveStats();
  saveStore();
  renderRewardCenter();

  if (entry.type === "game") {
    startGame();
  } else {
    elements.gameStatus.textContent = `${entry.name} purchased.`;
  }
}

function selectGame(gameId) {
  if (!isGameUnlocked(gameId)) return;

  store.activeGame = gameId;
  saveStore();
  startGame();
}

function startGame() {
  clearRoundTimers();
  firstPick = null;
  lockBoard = false;
  gameWonThisRound = false;

  const game = getActiveGame();
  elements.gameTitle.textContent = game.name;
  elements.gameCopy.textContent = game.description;
  elements.newGame.textContent = "New round";
  elements.gameArea.className = "game-area";
  elements.gameArea.innerHTML = "";
  elements.gameStatus.textContent = `Win this round for ${getRoundReward()} focus points.`;
  renderGamePicker();
  game.build();
}

function getActiveGame() {
  return gameCatalog.find((game) => game.id === store.activeGame) || gameCatalog[0];
}

function getDifficulty() {
  return difficultySettings[store.difficulty] || difficultySettings.easy;
}

function getRoundReward() {
  return getDifficulty().reward + (hasPerk("pointBooster") ? 10 : 0);
}

function isGameUnlocked(gameId) {
  return store.unlockedGames.includes(gameId);
}

function hasPerk(perkId) {
  return store.purchasedItems.includes(perkId);
}

function buildMemoryGame() {
  const pairs = getDifficulty().memoryPairs;
  const symbols = shuffle("ABCDEFGHIJKLMNOPQRSTUVWXYZ".slice(0, pairs).split("").flatMap((symbol) => [symbol, symbol]));

  setRoundState({ type: "memory" });
  elements.gameArea.className = "game-area memory-grid";
  elements.gameStatus.textContent = `Pick two tiles. Win: ${getRoundReward()} points.`;
  elements.gameArea.innerHTML = symbols
    .map(
      (symbol, index) => `
        <button class="memory-card" type="button" data-symbol="${symbol}" data-index="${index}" aria-label="Memory tile ${index + 1}"></button>
      `,
    )
    .join("");

  elements.gameArea.querySelectorAll(".memory-card").forEach((card) => {
    card.addEventListener("click", () => revealCard(card));
  });
}

function revealCard(card) {
  if (lockBoard || gameWonThisRound || card.classList.contains("revealed") || card.classList.contains("matched")) return;

  card.classList.add("revealed");
  card.textContent = card.dataset.symbol;

  if (!firstPick) {
    firstPick = card;
    elements.gameStatus.textContent = "Find its match.";
    return;
  }

  const secondPick = card;
  if (firstPick.dataset.symbol === secondPick.dataset.symbol) {
    firstPick.classList.add("matched");
    secondPick.classList.add("matched");
    firstPick = null;
    checkMemoryWin();
    return;
  }

  lockBoard = true;
  elements.gameStatus.textContent = "Almost. Try another pair.";
  scheduleRoundTask(() => {
    firstPick.classList.remove("revealed");
    secondPick.classList.remove("revealed");
    firstPick.textContent = "";
    secondPick.textContent = "";
    firstPick = null;
    lockBoard = false;
  }, 650);
}

function checkMemoryWin() {
  const cards = [...elements.gameArea.querySelectorAll(".memory-card")];
  const won = cards.every((card) => card.classList.contains("matched"));

  if (won) {
    finishGameWin();
  }
}

function buildPatternGame() {
  const settings = getDifficulty();
  const sequence = Array.from({ length: settings.patternLength }, () => randomItem(patternColors).id);

  setRoundState({
    type: "pattern",
    sequence,
    step: 0,
    accepting: false,
  });

  elements.gameArea.className = "game-area pattern-board";
  elements.gameStatus.textContent = `Watch the pattern. Win: ${getRoundReward()} points.`;
  elements.gameArea.innerHTML = patternColors
    .map(
      (color) => `
        <button class="pattern-pad tone-${color.id}" type="button" data-color="${color.id}">
          <span>${color.label}</span>
        </button>
      `,
    )
    .join("");

  elements.gameArea.querySelectorAll(".pattern-pad").forEach((pad) => {
    pad.addEventListener("click", () => handlePatternPick(pad));
  });

  playPatternSequence();
}

function playPatternSequence() {
  if (currentRound.type !== "pattern") return;

  const settings = getDifficulty();
  const pads = [...elements.gameArea.querySelectorAll(".pattern-pad")];
  currentRound.accepting = false;
  currentRound.step = 0;
  pads.forEach((pad) => {
    pad.disabled = true;
  });

  currentRound.sequence.forEach((colorId, index) => {
    scheduleRoundTask(() => {
      const pad = elements.gameArea.querySelector(`[data-color="${colorId}"]`);
      if (!pad) return;

      pad.classList.add("active");
      scheduleRoundTask(() => {
        pad.classList.remove("active");
      }, Math.max(240, settings.patternSpeed / 2));
    }, index * settings.patternSpeed);
  });

  scheduleRoundTask(() => {
    currentRound.accepting = true;
    pads.forEach((pad) => {
      pad.disabled = false;
    });
    elements.gameStatus.textContent = "Repeat the pattern.";
  }, currentRound.sequence.length * settings.patternSpeed + 180);
}

function handlePatternPick(pad) {
  if (!currentRound.accepting || gameWonThisRound) return;

  const colorId = pad.dataset.color;
  pad.classList.add("chosen");
  scheduleRoundTask(() => {
    pad.classList.remove("chosen");
  }, 180);

  if (colorId !== currentRound.sequence[currentRound.step]) {
    currentRound.accepting = false;
    elements.gameStatus.textContent = "Watch it once more.";
    scheduleRoundTask(playPatternSequence, 700);
    return;
  }

  currentRound.step += 1;

  if (currentRound.step === currentRound.sequence.length) {
    finishGameWin();
    return;
  }

  elements.gameStatus.textContent = `${currentRound.sequence.length - currentRound.step} left.`;
}

function buildNumberTrailGame() {
  const count = getDifficulty().trailCount;
  const numbers = shuffle(Array.from({ length: count }, (_, index) => index + 1));

  setRoundState({ type: "trail", next: 1, count });
  elements.gameArea.className = "game-area trail-grid";
  elements.gameStatus.textContent = `Tap 1 first. Win: ${getRoundReward()} points.`;
  elements.gameArea.innerHTML = numbers
    .map(
      (number) => `
        <button class="trail-number" type="button" data-number="${number}" aria-label="Number ${number}">
          ${number}
        </button>
      `,
    )
    .join("");

  elements.gameArea.querySelectorAll(".trail-number").forEach((button) => {
    button.addEventListener("click", () => handleTrailPick(button));
  });
}

function handleTrailPick(button) {
  if (gameWonThisRound) return;

  const number = Number(button.dataset.number);

  if (number !== currentRound.next) {
    button.classList.add("miss");
    elements.gameStatus.textContent = `Find ${currentRound.next} next.`;
    scheduleRoundTask(() => {
      button.classList.remove("miss");
    }, 240);
    return;
  }

  button.classList.add("matched");
  button.disabled = true;
  currentRound.next += 1;

  if (currentRound.next > currentRound.count) {
    finishGameWin();
    return;
  }

  elements.gameStatus.textContent = `Find ${currentRound.next} next.`;
}

function buildShapeFinderGame() {
  const settings = getDifficulty();

  setRoundState({
    type: "shapes",
    round: 0,
    rounds: settings.shapeRounds,
    choices: settings.shapeChoices,
    target: null,
  });

  elements.gameArea.className = "game-area shape-game";
  renderShapeRound();
}

function renderShapeRound() {
  if (gameWonThisRound || currentRound.type !== "shapes") return;

  const choices = shuffle(shapeCombos).slice(0, currentRound.choices);
  const target = randomItem(choices);
  currentRound.target = target.id;
  currentRound.round += 1;

  elements.gameStatus.textContent = `Round ${currentRound.round} of ${currentRound.rounds}. Win: ${getRoundReward()} points.`;
  elements.gameArea.innerHTML = `
    <div class="shape-target" aria-label="Target shape">
      ${renderShapeToken(target)}
      <strong>${target.label}</strong>
    </div>
    <div class="shape-grid">
      ${choices
        .map(
          (choice) => `
            <button class="shape-choice" type="button" data-combo="${choice.id}" aria-label="${choice.label}">
              ${renderShapeToken(choice)}
            </button>
          `,
        )
        .join("")}
    </div>
  `;

  elements.gameArea.querySelectorAll(".shape-choice").forEach((button) => {
    button.addEventListener("click", () => handleShapePick(button));
  });
}

function handleShapePick(button) {
  if (gameWonThisRound || currentRound.type !== "shapes") return;

  if (button.dataset.combo !== currentRound.target) {
    button.classList.add("miss");
    elements.gameStatus.textContent = "Match the shape and color.";
    scheduleRoundTask(() => {
      button.classList.remove("miss");
    }, 240);
    return;
  }

  button.classList.add("matched");

  if (currentRound.round >= currentRound.rounds) {
    finishGameWin();
    return;
  }

  scheduleRoundTask(renderShapeRound, 320);
}

function renderShapeToken(combo) {
  return `<span class="shape-token ${combo.shape} tone-${combo.tone}" aria-hidden="true"></span>`;
}

function finishGameWin() {
  if (gameWonThisRound) return;

  const reward = getRoundReward();
  gameWonThisRound = true;
  stats.points += reward;
  elements.gameStatus.textContent = `+${reward} focus points earned.`;
  elements.newGame.textContent = "Play again";
  saveStats();
  renderRewardCenter();
}

function setRoundState(state) {
  clearRoundTimers();
  currentRound = {
    timeouts: [],
    ...state,
  };
}

function scheduleRoundTask(callback, delay) {
  const timer = setTimeout(callback, delay);
  currentRound.timeouts.push(timer);
  return timer;
}

function clearRoundTimers() {
  currentRound.timeouts?.forEach((timer) => clearTimeout(timer));
  currentRound.timeouts = [];
}

function formatDate(value) {
  const date = new Date(`${value}T12:00:00`);
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    };
    return entities[character];
  });
}

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function shuffle(items) {
  return [...items].sort(() => Math.random() - 0.5);
}

function saveAndRender() {
  localStorage.setItem("momentumTasks", JSON.stringify(tasks));
  saveStats();
  renderTasks();
}

function saveStats() {
  localStorage.setItem("momentumStats", JSON.stringify(stats));
}

function saveStore() {
  localStorage.setItem("momentumStore", JSON.stringify(store));
  applyTheme();
}

function applyTheme() {
  document.body.classList.toggle("calm-theme", hasPerk("calmTheme"));
}

saveStore();
saveAndRender();
renderRewardCenter();
