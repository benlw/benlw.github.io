const day = 86400000;
const levels = ["NONE", "FIRST_QUARTILE", "SECOND_QUARTILE", "THIRD_QUARTILE", "FOURTH_QUARTILE"];
const month = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

export function dateAt(through, offset) {
  return new Date(Date.parse(through) + offset * day).toISOString().slice(0, 10);
}

export function snapshotFromResponse(payload, through) {
  const user = payload?.data?.user;
  const weeks = user?.contributionsCollection?.contributionCalendar?.weeks;
  if (payload?.errors?.length || user?.login !== "benlw" || !Array.isArray(weeks)) {
    throw new Error("GitHub did not return benlw's contribution calendar");
  }
  const from = dateAt(through, -364);
  const days = weeks.flatMap(week => week.contributionDays)
    .filter(entry => entry.date >= from && entry.date <= through);
  if (days.length !== 365 || days.some((entry, i) =>
    entry.date !== dateAt(from, i) || !levels.includes(entry.contributionLevel))) {
    throw new Error("Incomplete or invalid contribution calendar");
  }
  return { through, levels: days.map(entry => levels.indexOf(entry.contributionLevel)).join("") };
}

// Avoid daily bot commits when only empty days roll over within the same week.
export function needsRefresh(previous, next) {
  const elapsed = (Date.parse(next.through) - Date.parse(previous.through)) / day;
  if (elapsed < 0) throw new Error("Refusing an older calendar");
  if (elapsed + new Date(previous.through).getUTCDay() >= 7) return true;
  return !previous.levels.startsWith("0".repeat(elapsed)) ||
    previous.levels.slice(elapsed).padEnd(365, "0") !== next.levels;
}

function period(firstSunday, cells, offset, weeks) {
  const months = [];
  for (let col = 0; col < weeks - 1; col++) {
    const sunday = new Date(firstSunday + (offset + col) * 7 * day);
    // Carry a month starting in the last column of the first row to the next row.
    const carry = offset > 0 && col === 0 && sunday.getUTCDate() <= 14;
    if (sunday.getUTCDate() <= 7 || carry) {
      months.push(`<span style="grid-column:${col + 1}">${month.format(sunday)}</span>`);
    }
  }
  const columns = cells.slice(offset * 7, (offset + weeks) * 7);
  return `<div class="activity-period" aria-hidden="true">
  <div class="activity-days"><span>Mon</span><span>Wed</span><span>Fri</span></div>
  <div class="activity-range" style="--weeks:${weeks}">
    <div class="activity-months">${months.join("")}</div>
    <div class="activity-cells">${columns.join("")}</div>
  </div>
</div>`;
}

function square(level) {
  return `<i data-level="${level}"></i>`;
}

export function renderActivity({ through, levels: scores }) {
  if (!/^\d{4}-\d\d-\d\d$/.test(through) || dateAt(through, 0) !== through ||
      typeof scores !== "string" || !/^[0-4]{365}$/.test(scores)) {
    throw new Error("Invalid GitHub activity snapshot");
  }
  const start = dateAt(through, -364);
  const padding = new Date(start).getUTCDay();
  const sunday = Date.parse(start) - padding * day;
  const cells = [...Array(padding).fill("<i></i>"), ...Array.from(scores, square)];
  const active = scores.replaceAll("0", "").length;
  const summary = `${active} active ${active === 1 ? "day" : "days"} in the past year`;
  return `<div class="activity" data-activity>
  <div class="activity-head">
    <h3><i class="fa-brands fa-github" aria-hidden="true"></i>GitHub Activity</h3>
    <a href="https://github.com/benlw" target="_blank" rel="noopener noreferrer">@benlw<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 12 13 3M5 3H13V11"/></svg></a>
  </div>
  <div class="activity-calendar" data-start="${start}" role="group" aria-label="GitHub activity from ${start} to ${through}. ${summary}." aria-describedby="activity-help">
${period(sunday, cells, 0, 27)}
${period(sunday, cells, 27, 26)}
  </div>
  <span id="activity-help" hidden>Use the up and down arrows to move by day, left and right to move by week, and Escape to reset.</span>
  <div class="activity-foot">
    <span role="status">${summary}</span>
    <span class="activity-key" aria-hidden="true">Less${levels.map((_, i) => square(i)).join("")}More</span>
  </div>
</div>`;
}
