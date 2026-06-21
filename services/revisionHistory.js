const cheerio = require("cheerio");
const Revision = require("../models/Revision");
const Ticket = require("../models/Ticket");
const logger = require("../lib/logger");

const TRACKED_FIELDS = ["status", "assignee", "assigned to"];

// Each field change is a `.historicalCellContainer`. The field name lives on the
// [columnId] element; the value markup differs by change type:
//
//   1) Initial:
//      <div columnId="fld...">Status</div>
//      <div class="historicalCellValue nullToValue">
//        <span title="To do">To do</span>
//      </div>
//
//   2) Text diffL strikethrough = old, success = new:
//      <div class="historicalCellValue diff" data-columntype="text">
//        <span class="... strikethrough">User 1</span>            <- old
//        <span class="... colors-background-success">User 2</span> <- new
//      </div>
//
//   3) Select diff: #Plus = new, #Minus/line-through = old:
//      <div class="historicalCellValue diff" data-columntype="select">
//        <span class="pill"><div title="Done">Done</div></span>  ...#Plus  <- new
//        <span class="pill" style="line-through"><div title="To do">To do</div></span> ...#Minus <- old
//      </div>

function valueOf($, el) {
  const titled = $(el).find("[title]").first().attr("title");
  if (titled) return titled;
  return $(el).text().trim() || null;
}

function parseDiff($, value) {
  const strike = value.find(".strikethrough").first();
  if (strike.length) {
    return {
      oldValue: strike.text().trim() || null,
      newValue:
        value
          .find(".colors-background-success")
          .not(".strikethrough")
          .first()
          .text()
          .trim() || null,
    };
  }

  let oldValue = null;
  let newValue = null;
  value.find(".pill").each((_, pill) => {
    const $pill = $(pill);
    const label =
      $pill.find("[title]").first().attr("title") ||
      $pill.text().trim() ||
      null;
    const href = $pill.parent().find("use").attr("href") || "";
    const removed =
      href.includes("Minus") ||
      ($pill.attr("style") || "").includes("line-through");
    if (removed) oldValue = label;
    else newValue = label;
  });
  return { oldValue, newValue };
}

function parseActivityHtml(html, trackedFields) {
  const $ = cheerio.load(html);
  const cells = [];

  $(".historicalCellContainer").each((_, container) => {
    const columnType = $(container).find("[columnId]").first().text().trim();
    if (!trackedFields.includes(columnType.toLowerCase())) return;

    const value = $(container).find(".historicalCellValue").first();
    const isDiff = (value.attr("class") || "").includes("diff");

    const { oldValue, newValue } = isDiff
      ? parseDiff($, value)
      : { oldValue: null, newValue: valueOf($, value) };

    cells.push({ columnType, oldValue, newValue });
  });

  return cells;
}

function parseRevisions(
  response,
  issueId,
  { trackedFields = TRACKED_FIELDS } = {},
) {
  const data = response.data || response;
  const activities = data.rowActivityInfoById || {};
  const ids = data.orderedActivityAndCommentIds || Object.keys(activities);

  const revisions = [];

  for (const activityId of ids) {
    const activity = activities[activityId];
    if (!activity || !activity.diffRowHtml) continue;

    for (const cell of parseActivityHtml(activity.diffRowHtml, trackedFields)) {
      revisions.push({
        uuid: activityId,
        issueId,
        columnType: cell.columnType,
        oldValue: cell.oldValue,
        newValue: cell.newValue,
        createdDate: new Date(activity.createdTime),
        authoredBy: activity.originatingUserId,
      });
    }
  }

  return revisions;
}

async function storeRevisions(revisions) {
  if (!revisions.length) return 0;

  // dedupe by issueId + uuid + columnType so one bulkWrite batch never has two
  // upserts hitting the same doc, which mongo rejects as a conflict. last one wins.
  const deduped = new Map();
  for (const revision of revisions) {
    deduped.set(`${revision.issueId}|${revision.uuid}|${revision.columnType}`, revision);
  }
  revisions = [...deduped.values()];

  const ops = revisions.map((revision) => ({
    updateOne: {
      filter: {
        issueId: revision.issueId,
        uuid: revision.uuid,
        columnType: revision.columnType,
      },
      update: revision,
      upsert: true,
    },
  }));

  await Revision.bulkWrite(ops, { ordered: false });
  return revisions.length;
}

async function scrapeTicketRevisions(client, ticket) {
  const pages = await client.getRevisionHistory(ticket.airtableId, ticket.baseId);
  const revisions = pages.flatMap((page) => parseRevisions(page, ticket.airtableId));
  return storeRevisions(revisions);
}

async function syncRevisions(client) {
  const tickets = await Ticket.find({}, "airtableId baseId");
  let total = 0;

  for (const ticket of tickets) {
    try {
      total += await scrapeTicketRevisions(client, ticket);
    } catch (err) {
      if (err.code === "COOKIES_INVALID") throw err;
      logger.error(
        { recordId: ticket.airtableId, status: err.status, body: err.body, err: err.message },
        "revision scrape failed, skipping",
      );
    }
  }

  logger.info({ total }, "revisions sync complete");
  return total;
}

module.exports = { parseRevisions, storeRevisions, syncRevisions };
