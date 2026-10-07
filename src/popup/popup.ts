import type { FilterSettings } from "../domain/FilterSettings";
import { APPLY_SETTINGS_MESSAGE } from "../messages";
import { createDefaultSettings, listPresets } from "../rules/presets";
import { formatKeywordList, parseKeywordList } from "../storage/keywords";
import { loadSettings, saveSettings } from "../storage/settings";
import { parseUserNumber } from "../utils/money";

const form = requireElement<HTMLFormElement>("settings-form");
const enabledInput = requireElement<HTMLInputElement>("enabled");
const presetSelect = requireElement<HTMLSelectElement>("preset");
const desiredInput = requireElement<HTMLTextAreaElement>("desired");
const opportunityInput = requireElement<HTMLTextAreaElement>("opportunity");
const forbiddenInput = requireElement<HTMLTextAreaElement>("forbidden");
const minPriceInput = requireElement<HTMLInputElement>("min-price");
const maxPriceInput = requireElement<HTMLInputElement>("max-price");
const minScoreInput = requireElement<HTMLInputElement>("min-score");
const hideInput = requireElement<HTMLInputElement>("hide-irrelevant");
const showScoreInput = requireElement<HTMLInputElement>("show-score");
const showReasonsInput = requireElement<HTMLInputElement>("show-reasons");
const resetButton = requireElement<HTMLButtonElement>("reset");
const status = requireElement<HTMLParagraphElement>("status");

let fillingForm = false;

for (const preset of listPresets()) {
  const option = document.createElement("option");
  option.value = preset.id;
  option.textContent = preset.name;
  presetSelect.append(option);
}

const customOption = document.createElement("option");
customOption.value = "personalizado";
customOption.textContent = "Personalizado";
presetSelect.append(customOption);

presetSelect.addEventListener("change", () => {
  const preset = listPresets().find((item) => item.id === presetSelect.value);
  if (!preset) return;
  desiredInput.value = formatKeywordList(preset.desiredKeywords);
  opportunityInput.value = formatKeywordList(preset.opportunityKeywords);
  forbiddenInput.value = formatKeywordList(preset.forbiddenKeywords);
});

for (const field of [desiredInput, opportunityInput, forbiddenInput]) {
  field.addEventListener("input", () => {
    if (fillingForm) return;
    presetSelect.value = "personalizado";
  });
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const settings = readForm();
  if (
    settings.minPrice !== undefined &&
    settings.maxPrice !== undefined &&
    settings.minPrice > settings.maxPrice
  ) {
    setStatus("O preço mínimo está acima do preço máximo.");
    return;
  }
  void persist(settings, "Configurações salvas.");
});

resetButton.addEventListener("click", () => {
  void persist(createDefaultSettings(), "Padrões restaurados.");
});

void loadSettings()
  .then((settings) => {
    fillForm(settings);
  })
  .catch(() => {
    setStatus("Não foi possível ler as configurações.");
  });

async function persist(settings: FilterSettings, message: string): Promise<void> {
  try {
    const saved = await saveSettings(settings);
    fillForm(saved);
    const delivered = await notifyActiveTab(saved);
    setStatus(delivered ? message : "Salvo neste navegador. Abra uma listagem da OLX para aplicar.");
  } catch {
    setStatus("Não foi possível salvar.");
  }
}

async function notifyActiveTab(settings: FilterSettings): Promise<boolean> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === undefined) return false;

  try {
    await chrome.tabs.sendMessage(tab.id, {
      type: APPLY_SETTINGS_MESSAGE,
      settings,
    });
    return true;
  } catch {
    return false;
  }
}

function fillForm(settings: FilterSettings): void {
  fillingForm = true;
  const known = listPresets().some((preset) => preset.id === settings.presetId);
  enabledInput.checked = settings.enabled;
  presetSelect.value = known ? settings.presetId : "personalizado";
  desiredInput.value = formatKeywordList(settings.desiredKeywords);
  opportunityInput.value = formatKeywordList(settings.opportunityKeywords);
  forbiddenInput.value = formatKeywordList(settings.forbiddenKeywords);
  minPriceInput.value = settings.minPrice === undefined ? "" : String(settings.minPrice);
  maxPriceInput.value = settings.maxPrice === undefined ? "" : String(settings.maxPrice);
  minScoreInput.value = String(settings.minScore);
  hideInput.checked = settings.hideIrrelevant;
  showScoreInput.checked = settings.showScore;
  showReasonsInput.checked = settings.showReasons;
  fillingForm = false;
}

function readForm(): FilterSettings {
  const minPrice = parseUserNumber(minPriceInput.value);
  const maxPrice = parseUserNumber(maxPriceInput.value);
  const minScore = parseUserNumber(minScoreInput.value);

  return {
    enabled: enabledInput.checked,
    presetId: presetSelect.value,
    desiredKeywords: parseKeywordList(desiredInput.value),
    opportunityKeywords: parseKeywordList(opportunityInput.value),
    forbiddenKeywords: parseKeywordList(forbiddenInput.value),
    ...(minPrice !== undefined ? { minPrice } : {}),
    ...(maxPrice !== undefined ? { maxPrice } : {}),
    minScore: minScore ?? 0,
    hideIrrelevant: hideInput.checked,
    showScore: showScoreInput.checked,
    showReasons: showReasonsInput.checked,
  };
}

function setStatus(message: string): void {
  status.textContent = message;
}

function requireElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!(element instanceof HTMLElement)) {
    throw new Error(`Elemento #${id} não encontrado.`);
  }
  return element as unknown as T;
}
