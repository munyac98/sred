const { test } = require("node:test");
const assert = require("node:assert");
const { parseRevisions } = require("../services/revisionHistory");

const ACTIVITY_ID = "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6";

function makeResponse(diffRowHtml) {
  return {
    data: {
      orderedActivityAndCommentIds: [ACTIVITY_ID],
      rowActivityInfoById: {
        [ACTIVITY_ID]: {
          createdTime: "2020-01-01T00:00:00.000Z",
          originatingUserId: "usr1",
          diffRowHtml,
        },
      },
    },
  };
}

const statusDiff =
  '<div class="historicalCellContainer"><div columnId="c1">Status</div><div class="historicalCellValue diff"><div><span class="pill"><span title="Done">Done</span></span><use href="#Plus"></use></div><div><span class="pill"><span title="To do">To do</span></span><use href="#Minus"></use></div></div></div>';

const assigneeDiff =
  '<div class="historicalCellContainer"><div columnId="c2">Assigned To</div><div class="historicalCellValue diff"><span class="strikethrough">User 1</span><span class="colors-background-success">User 2</span></div></div>';

const statusInitial =
  '<div class="historicalCellContainer"><div columnId="c1">Status</div><div class="historicalCellValue nullToValue"><span title="To do">To do</span></div></div>';

const untracked =
  '<div class="historicalCellContainer"><div columnId="c3">Priority</div><div class="historicalCellValue nullToValue"><span title="Low">Low</span></div></div>';

test("parses a Status select-diff from To do to Done", () => {
  const [rev] = parseRevisions(makeResponse(statusDiff), "rec1");
  assert.strictEqual(rev.columnType, "Status");
  assert.strictEqual(rev.oldValue, "To do");
  assert.strictEqual(rev.newValue, "Done");
  assert.strictEqual(rev.uuid, ACTIVITY_ID);
  assert.strictEqual(rev.issueId, "rec1");
  assert.strictEqual(rev.authoredBy, "usr1");
  assert.ok(rev.createdDate instanceof Date);
});

test("parses an Assignee text-diff from User 1 to User 2", () => {
  const [rev] = parseRevisions(makeResponse(assigneeDiff), "rec1");
  assert.strictEqual(rev.columnType, "Assigned To");
  assert.strictEqual(rev.oldValue, "User 1");
  assert.strictEqual(rev.newValue, "User 2");
});

test("parses an initial set with no old value", () => {
  const [rev] = parseRevisions(makeResponse(statusInitial), "rec1");
  assert.strictEqual(rev.oldValue, null);
  assert.strictEqual(rev.newValue, "To do");
});

test("ignores untracked fields", () => {
  assert.strictEqual(parseRevisions(makeResponse(untracked), "rec1").length, 0);
});

test("skips activities with no diffRowHtml", () => {
  const response = {
    data: { rowActivityInfoById: { [ACTIVITY_ID]: { createdTime: "2020-01-01T00:00:00Z", originatingUserId: "usr1" } } },
  };
  assert.deepStrictEqual(parseRevisions(response, "rec1"), []);
});
