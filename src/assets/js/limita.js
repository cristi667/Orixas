/* Limita zilnică a uneltelor gratuite. Ține minte în browser doar data și câte folosiri au fost. */
const KEY = "orixasLimite";
let memory = {};

const today = () => new Date().toLocaleDateString("sv-SE");

function load() {
  try {
    memory = JSON.parse(localStorage.getItem(KEY)) || memory;
  } catch {
    /* Fără acces la localStorage numărăm doar cât e pagina deschisă. */
  }
  if (memory.zi !== today()) memory = { zi: today() };
  return memory;
}

export const left = (tool, max) => Math.max(0, max - (Number(load()[tool]) || 0));

export function use(tool) {
  const state = load();
  state[tool] = (Number(state[tool]) || 0) + 1;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* vezi mai sus */
  }
}
