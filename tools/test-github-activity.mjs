import assert from "node:assert/strict";
import { test } from "node:test";
import { dateAt, needsRefresh, renderActivity, snapshotFromResponse } from "./github-activity.mjs";

const through = "2024-03-02";
const empty = "0".repeat(365);
function calendar() {
  const days = Array.from({ length: 365 }, (_, i) => ({
    date: dateAt(through, i - 364),
    contributionLevel: "NONE",
  }));
  const weeks = [{ contributionDays: days.slice(0, 1) }];
  for (let i = 1; i < days.length; i += 7) {
    weeks.push({ contributionDays: days.slice(i, i + 7) });
  }
  const contributionsCollection = { contributionCalendar: { weeks } };
  const payload = { data: { user: { login: "benlw", contributionsCollection } } };
  return { days, weeks, payload };
}

test("calendar covers leap days, counts active dates, and places each day only once", () => {
  const { days, payload } = calendar();
  assert.equal(days[362].date, "2024-02-29");
  days[0].contributionLevel = "FIRST_QUARTILE";
  days[362].contributionLevel = "FOURTH_QUARTILE";
  const snapshot = snapshotFromResponse(payload, through);
  assert.equal(snapshot.levels, "1" + "0".repeat(361) + "400");
  const html = renderActivity(snapshot);
  const cells = [...html.matchAll(/class="activity-cells">(.+?)<\/div>/g)];
  assert.equal(cells.length, 2);
  assert.equal(cells[0][1].match(/data-level/g).length, 27 * 7 - 6);
  assert.equal(cells[1][1].match(/data-level/g).length, 26 * 7);
  assert.match(html, /2 active days in the past year/);
  assert.match(html, /data-start="2023-03-04"/);
});

test("rejects partial GraphQL responses, missing or duplicate dates and unknown levels", () => {
  for (const damage of [
    ({ payload }) => { payload.errors = [{ message: "partial response" }]; },
    ({ payload }) => { payload.data.user = null; },
    ({ weeks }) => weeks.pop(),
    ({ days }) => { days[7].date = days[6].date; },
    ({ days }) => { days[7].contributionLevel = "UNKNOWN"; },
  ]) {
    const input = calendar();
    damage(input);
    assert.throws(() => snapshotFromResponse(input.payload, through));
  }
  assert.throws(() => renderActivity({ through, levels: "01234" }));
  assert.throws(() => renderActivity({ through: "2024-02-30", levels: empty }));
});

test("refresh on contributions, expired activity or week changes, not empty days", () => {
  const old = { through: "2026-12-20", levels: empty.slice(1) + "2" };
  const next = { through: "2026-12-22", levels: empty.slice(3) + "200" };
  assert.equal(needsRefresh(old, old), false);
  assert.equal(needsRefresh(old, next), false);
  assert.equal(needsRefresh(old, { ...next, levels: empty.slice(3) + "201" }), true);
  assert.equal(needsRefresh({ ...old, levels: "4" + old.levels.slice(1) }, next), true);
  assert.equal(needsRefresh(old, { through: "2026-12-27", levels: empty.slice(8) + "20000000" }), true);
  assert.throws(() => needsRefresh(next, old));
});
