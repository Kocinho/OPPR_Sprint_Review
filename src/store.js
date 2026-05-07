/**
 * store.js — správa dat sprintů v localStorage
 */

const STORAGE_KEY = 'devops_sprints';
const CONFIG_KEY  = 'devops_config';

export function saveSprint(sprintData) {
  const all = loadAllSprints();
  all[sprintData.sprintNum] = {
    ...sprintData,
    savedAt: new Date().toISOString(),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
}

export function loadAllSprints() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

export function loadSprint(num) {
  return loadAllSprints()[num] || null;
}

export function deleteSprint(num) {
  const all = loadAllSprints();
  delete all[num];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
}

export function getSprintNums() {
  return Object.keys(loadAllSprints())
    .map(Number)
    .sort((a, b) => b - a);
}

export function saveConfig(cfg) {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
}

export function loadConfig() {
  try {
    return JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}');
  } catch {
    return {};
  }
}

export function exportAllData() {
  return JSON.stringify({
    sprints: loadAllSprints(),
    config: loadConfig(),
    exportedAt: new Date().toISOString(),
  }, null, 2);
}

export function importData(jsonStr) {
  const data = JSON.parse(jsonStr);
  if (data.sprints) localStorage.setItem(STORAGE_KEY, JSON.stringify(data.sprints));
  if (data.config)  localStorage.setItem(CONFIG_KEY,  JSON.stringify(data.config));
}
