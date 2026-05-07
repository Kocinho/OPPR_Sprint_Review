/**
 * parser.js — zpracování vstupních souborů sprintu
 * Vstup:  - DevOps CSV (tasky)
 *         - Clockify CSV (záznamy práce)
 *         - Docházka HTML (Intraportál VUT) — 1 nebo 2 soubory na předělu měsíců
 * Výstup: strukturovaný objekt SprintData
 */

// ─── Konstanty ─────────────────────────────────────────────────────────────
const HOURS_PER_DAY = 6;
const MEETING_PATTERN = /schůzk/i;  // tasky obsahující "schůzky" se ignorují

// FTE konfigurace — přidej/uprav dle potřeby
export const FTE_CONFIG = {
  'Michal Adámek':    1.0,
  'Patrik Demský':    1.0,
  'Radka Havelková':  0.5,
  'Konstantin Kokh':  0.8,
  'Martin Kolář':     1.0,
  'Rostislav Krutiš': 1.0,
  'Jitka Kubová':     1.0,
  'Jan.Majstrik':     1.0,
  'Pavel Miček':      1.0,
  'Jiří Nosek':       1.0,
  'Judita Piknerová': 1.0,
  'Jaroslav Pográn':  1.0,
  'Šimon Staňo':      1.0,
  'Vladimír Vlk':     1.0,
  'Radomír Zatloukal':1.0,
};

// Zaměstnanci mimo DevOps tým — vyloučeni z reportů
export const EXCLUDED_USERS = new Set(['Dušan Koc']);

// Mapování: HTML docházka (Příjmení Jméno) → Clockify (Jméno Příjmení)
const ATT_TO_CLOCK = {
  'Adámek Michal':    'Michal Adámek',
  'Demský Patrik':    'Patrik Demský',
  'Havelková Radka':  'Radka Havelková',
  'Koc Dušan':        'Dušan Koc',
  'Kokh Konstantin':  'Konstantin Kokh',
  'Kolář Martin':     'Martin Kolář',
  'Krutiš Rostislav': 'Rostislav Krutiš',
  'Kubová Jitka':     'Jitka Kubová',
  'Majstrík Ján':     'Jan.Majstrik',
  'Miček Pavel':      'Pavel Miček',
  'Nosek Jiří':       'Jiří Nosek',
  'Piknerová Judita': 'Judita Piknerová',
  'Pográn Jaroslav':  'Jaroslav Pográn',
  'Staňo Šimon':      'Šimon Staňo',
  'Vlk Vladimír':     'Vladimír Vlk',
  'Zatloukal Radomír':'Radomír Zatloukal',
};

// ─── Utility ───────────────────────────────────────────────────────────────
function parseAssignee(s) {
  if (!s) return '';
  const m = s.match(/^(.+?)\s*\(\d+\)/);
  return m ? m[1].trim() : s.trim();
}

function devopsNameToClockify(name) {
  const parts = name.trim().split(' ');
  if (parts.length === 2) return `${parts[1]} ${parts[0]}`;
  return name;
}

function isPresent(val) {
  if (!val || val.trim() === '') return true;
  const v = val.trim();
  if (v.includes('HO')) return true;
  if (['D','L','OČR','SBO','DLP','SV','Ne','So'].includes(v)) return false;
  if (v.toLowerCase() === 'd' || v.toLowerCase() === 'l') return false;
  return false;
}

function statusLabel(val) {
  if (!val || val.trim() === '') return '';
  const v = val.trim();
  const map = { HO:'HO', D:'Dov', L:'Lék', OČR:'OČR', SBO:'SBO', DLP:'DLP', SV:'Svátek' };
  return map[v] || (v.includes('HO') ? 'HO' : v.slice(0,4));
}

// ─── Parser: DevOps CSV ────────────────────────────────────────────────────
export function parseDevops(csvText) {
  const lines = csvText.trim().split('\n');
  const headers = parseCSVLine(lines[0]);
  const tasks = [];

  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const vals = parseCSVLine(lines[i]);
    const row = {};
    headers.forEach((h, idx) => row[h.replace(/^\uFEFF/, '').trim()] = (vals[idx] || '').trim());

    const id = row['ID'];
    const title = row['Title'] || '';
    if (MEETING_PATTERN.test(title)) continue;  // přeskoč schůzkové tasky

    tasks.push({
      id,
      type:      row['Work Item Type'] || 'Task',
      title,
      state:     row['State'] || '',
      assignee:  devopsNameToClockify(parseAssignee(row['Assigned To'])),
      effort:    row['Effort'] ? parseFloat(row['Effort']) : null,
      remaining: row['Remaining Work'] ? parseFloat(row['Remaining Work']) : null,
      completed: row['Completed Work'] ? parseFloat(row['Completed Work']) : null,
    });
  }
  return tasks;
}

// ─── Parser: Clockify CSV ──────────────────────────────────────────────────
export function parseClockify(csvText) {
  const lines = csvText.trim().split('\n');
  const headers = parseCSVLine(lines[0]);
  const entries = [];

  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const vals = parseCSVLine(lines[i]);
    const row = {};
    headers.forEach((h, idx) => row[h.replace(/^\uFEFF/, '').trim()] = (vals[idx] || '').trim());

    const desc = row['Description'] || '';
    const hours = parseFloat(row['Duration (decimal)'] || '0');
    const user = row['User'] || '';
    const project = row['Project'] || '';
    const date = row['Start Date'] || '';

    if (EXCLUDED_USERS.has(user)) continue;

    // Klasifikace záznamu
    const allNums = [...desc.matchAll(/#(\d+)/g)].map(m => m[1]);
    const sixPlus = allNums.filter(n => n.length >= 6);
    const fiveLess = allNums.filter(n => n.length < 6);

    let type = 'other';
    let taskId = null;
    let requestId = null;

    if (sixPlus.length > 0) {
      type = 'request';
      requestId = sixPlus[0];
    } else if (fiveLess.length > 0) {
      type = 'devops';
      taskId = fiveLess[0];
    }

    entries.push({ user, project, desc, date, hours, type, taskId, requestId });
  }
  return entries;
}

// ─── Parser: Docházka HTML ─────────────────────────────────────────────────
export function parseAttendance(htmlTexts) {
  // Přijímá pole HTML řetězců (1 nebo 2 soubory)
  const allDayData = {};  // attName -> { dayKey -> {present, label} }

  for (const html of htmlTexts) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const table = doc.querySelector('table');
    if (!table) continue;

    const rows = table.querySelectorAll('tr');
    const headerCells = rows[0].querySelectorAll('th, td');
    const dayCols = Array.from(headerCells).map(c => c.textContent.trim());

    // Detekuj měsíc z titulku stránky nebo h1/h2
    const titleEl = doc.querySelector('h1, h2, h3, .title, title');
    const titleText = titleEl ? titleEl.textContent : '';
    const monthMatch = titleText.match(/(leden|únor|březen|duben|květen|červen|červenec|srpen|září|říjen|listopad|prosinec)/i);
    const yearMatch = titleText.match(/\b(202\d)\b/);
    const monthNames = ['leden','únor','březen','duben','květen','červen','červenec','srpen','září','říjen','listopad','prosinec'];
    const monthNum = monthMatch ? monthNames.indexOf(monthMatch[1].toLowerCase()) + 1 : null;
    const year = yearMatch ? parseInt(yearMatch[1]) : new Date().getFullYear();

    for (let i = 1; i < rows.length; i++) {
      const cells = rows[i].querySelectorAll('th, td');
      if (!cells.length) continue;
      const attName = cells[0].textContent.trim();
      if (!attName || attName === 'Jméno') continue;

      if (!allDayData[attName]) allDayData[attName] = {};

      for (let j = 1; j < cells.length && j < dayCols.length; j++) {
        const dayNum = dayCols[j];
        if (!dayNum || isNaN(parseInt(dayNum))) continue;
        const txt = cells[j].textContent.trim();
        // Klíč: YYYY-MM-DD
        if (monthNum && year) {
          const key = `${year}-${String(monthNum).padStart(2,'0')}-${String(dayNum).padStart(2,'0')}`;
          allDayData[attName][key] = {
            present: isPresent(txt),
            label: statusLabel(txt),
            raw: txt,
          };
        } else {
          // Fallback: jen číslo dne
          allDayData[attName][dayNum] = { present: isPresent(txt), label: statusLabel(txt), raw: txt };
        }
      }
    }
  }

  // Převeď na clockify jména
  const result = {};
  for (const [attName, days] of Object.entries(allDayData)) {
    const cname = ATT_TO_CLOCK[attName];
    if (!cname || EXCLUDED_USERS.has(cname)) continue;
    result[cname] = days;
  }
  return result;
}

// ─── Hlavní výpočet: SprintData ────────────────────────────────────────────
export function computeSprint({ sprintNum, sprintDays, devopsTasks, clockifyEntries, attendance, mayPresence = {} }) {
  const users = new Set([
    ...Object.keys(FTE_CONFIG),
    ...clockifyEntries.map(e => e.user),
  ]);
  // Odeber excluded
  for (const ex of EXCLUDED_USERS) users.delete(ex);

  // Spočítej hodiny z Clockify per user
  const clockByUser = {};
  for (const u of users) {
    clockByUser[u] = { devopsH: 0, reqH: 0, otherH: 0, devopsTasks: {}, requests: {}, otherProjects: {} };
  }
  for (const e of clockifyEntries) {
    if (!clockByUser[e.user]) continue;
    const cu = clockByUser[e.user];
    if (e.type === 'devops') {
      cu.devopsH += e.hours;
      cu.devopsTasks[e.taskId] = (cu.devopsTasks[e.taskId] || 0) + e.hours;
    } else if (e.type === 'request') {
      cu.reqH += e.hours;
      if (!cu.requests[e.requestId]) cu.requests[e.requestId] = { hours: 0, desc: e.desc, project: e.project };
      cu.requests[e.requestId].hours += e.hours;
    } else {
      cu.otherH += e.hours;
      cu.otherProjects[e.project] = (cu.otherProjects[e.project] || 0) + e.hours;
    }
  }

  // DevOps tasky per assignee
  const tasksByUser = {};
  for (const t of devopsTasks) {
    if (!tasksByUser[t.assignee]) tasksByUser[t.assignee] = [];
    tasksByUser[t.assignee].push(t);
  }

  // Sestavení výsledku per person
  const people = {};
  for (const cname of users) {
    const fte = FTE_CONFIG[cname] ?? 1.0;
    const days = attendance[cname] || {};

    // Spočítej přítomné dny ze sprintu
    let presentCount = 0;
    const dayDetails = {};
    for (const d of sprintDays) {
      const info = days[d];
      let present, label;
      if (d === '__may4__' || mayPresence[cname] !== undefined) {
        // Speciální dny mimo docházkový HTML
        present = mayPresence[cname] ?? null;
        label = present ? '✓' : '?';
      } else if (info) {
        present = info.present;
        label = info.label;
      } else {
        present = null;
        label = '?';
      }
      if (present === true) presentCount++;
      dayDetails[d] = { present, label };
    }

    const expectedH = Math.round(presentCount * HOURS_PER_DAY * fte * 10) / 10;
    const cu = clockByUser[cname] || { devopsH:0, reqH:0, otherH:0, devopsTasks:{}, requests:{}, otherProjects:{} };
    const totalLogged = Math.round((cu.devopsH + cu.reqH + cu.otherH) * 100) / 100;
    const perfPct = expectedH > 0 ? Math.round(totalLogged / expectedH * 1000) / 10 : 0;

    // Přiřazené tasky + unlogged
    const assigned = tasksByUser[cname] || [];
    const loggedIds = new Set(Object.keys(cu.devopsTasks));
    const unlogged = assigned.filter(t =>
      !['Done','Removed'].includes(t.state) && !loggedIds.has(t.id)
    );

    // Kapacita
    const capacityH = Math.round(presentCount * HOURS_PER_DAY * fte * 10) / 10;
    const remainingH = assigned
      .filter(t => !['Done','Removed'].includes(t.state))
      .reduce((s, t) => s + (t.remaining || 0), 0);
    const freeH = Math.round((capacityH - remainingH) * 10) / 10;
    const loadPct = capacityH > 0 ? Math.round(remainingH / capacityH * 1000) / 10 : 0;

    people[cname] = {
      cname, fte,
      presentDays: presentCount,
      absentDays: sprintDays.length - presentCount,
      expectedH, totalLogged, perfPct,
      devopsH: Math.round(cu.devopsH * 100) / 100,
      reqH:    Math.round(cu.reqH * 100) / 100,
      otherH:  Math.round(cu.otherH * 100) / 100,
      loggedTasks: Object.keys(cu.devopsTasks),
      devopsTasksH: cu.devopsTasks,
      requests: cu.requests,
      otherProjects: cu.otherProjects,
      assignedTasks: assigned,
      unloggedTasks: unlogged,
      capacityH, remainingH, freeH, loadPct,
      days: dayDetails,
    };
  }

  // Týmové součty (vyloučení prázdní uživatelé bez docházky i bez clockify)
  const teamPeople = Object.values(people).filter(p => p.presentDays > 0 || p.totalLogged > 0);
  const totalExpected   = Math.round(teamPeople.reduce((s,p) => s + p.expectedH, 0) * 10) / 10;
  const totalLogged     = Math.round(teamPeople.reduce((s,p) => s + p.totalLogged, 0) * 100) / 100;
  const totalDevops     = Math.round(teamPeople.reduce((s,p) => s + p.devopsH, 0) * 100) / 100;
  const totalReq        = Math.round(teamPeople.reduce((s,p) => s + p.reqH, 0) * 100) / 100;
  const totalOther      = Math.round(teamPeople.reduce((s,p) => s + p.otherH, 0) * 100) / 100;
  const avgPerf         = totalExpected > 0 ? Math.round(totalLogged / totalExpected * 1000) / 10 : 0;
  const totalCapacity   = Math.round(teamPeople.reduce((s,p) => s + p.capacityH, 0) * 10) / 10;
  const totalRemaining  = Math.round(teamPeople.reduce((s,p) => s + p.remainingH, 0) * 10) / 10;
  const zeroLoggers     = teamPeople.filter(p => p.totalLogged === 0 && p.presentDays > 0).map(p => p.cname);
  const unloggedCount   = teamPeople.reduce((s,p) => s + p.unloggedTasks.length, 0);

  const allRequests = {};
  for (const entry of clockifyEntries) {
    if (entry.type !== 'request') continue;
    if (!allRequests[entry.requestId]) {
      allRequests[entry.requestId] = { hours: 0, desc: entry.desc, project: entry.project, users: new Set(), dates: new Set() };
    }
    allRequests[entry.requestId].hours += entry.hours;
    allRequests[entry.requestId].users.add(entry.user);
    allRequests[entry.requestId].dates.add(entry.date);
  }

  return {
    sprintNum,
    sprintDays,
    people,
    devopsTasks,
    allRequests: Object.fromEntries(
      Object.entries(allRequests).map(([id, r]) => [id, { ...r, users: [...r.users], dates: [...r.dates], hours: Math.round(r.hours * 100) / 100 }])
    ),
    totals: {
      memberCount: teamPeople.length,
      totalExpected, totalLogged, totalDevops, totalReq, totalOther,
      avgPerf, totalCapacity, totalRemaining,
      zeroLoggers, unloggedCount,
      devopsPct: totalLogged > 0 ? Math.round(totalDevops / totalLogged * 1000) / 10 : 0,
      reqPct:    totalLogged > 0 ? Math.round(totalReq    / totalLogged * 1000) / 10 : 0,
      otherPct:  totalLogged > 0 ? Math.round(totalOther  / totalLogged * 1000) / 10 : 0,
    },
  };
}

// ─── CSV helper ───────────────────────────────────────────────────────────
function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (inQuotes && line[i+1] === '"') { current += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (c === ',' && !inQuotes) {
      result.push(current); current = '';
    } else {
      current += c;
    }
  }
  result.push(current);
  return result;
}
