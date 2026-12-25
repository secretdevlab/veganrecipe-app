import test from "node:test";
import assert from "node:assert/strict";
import {
  classifyAvailability,
  clockToIso,
  missingFromRssIsNotDeletion,
  parseRss,
  secondsToIso,
  shortDescription,
} from "./sync-youtube.mjs";

const SAMPLE_RSS = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">
 <entry>
  <id>yt:video:hm2uyALGisA</id>
  <yt:videoId>hm2uyALGisA</yt:videoId>
  <title>6-Ingredient Chocolate-Dipped Vegan Coconut Macaroons</title>
  <link rel="alternate" href="https://www.youtube.com/shorts/hm2uyALGisA"/>
  <published>2026-12-21T14:24:50+00:00</published>
  <media:group>
   <media:description>Subscribe for a new vegan recipe every day: https://www.youtube.com/@justveganrecipes
Full recipes: https://veganrecipe.app

Crisp, toasted coconut edges, a chewy sweet center, and a glossy dark chocolate dip.</media:description>
  </media:group>
 </entry>
 <entry>
  <id>yt:video:-nrq-KAyi_A</id>
  <yt:videoId>-nrq-KAyi_A</yt:videoId>
  <title>10 Vegan Christmas Dinner Recipes Everyone Will Love</title>
  <link rel="alternate" href="https://www.youtube.com/watch?v=-nrq-KAyi_A"/>
  <published>2026-12-21T07:16:20+00:00</published>
  <media:group>
   <media:description>Ten festive, 100% plant-based Christmas dinner recipes everyone will love.</media:description>
  </media:group>
 </entry>
</feed>`;

test("parseRss reads ids, dates, and Shorts versus long videos", () => {
  const entries = parseRss(SAMPLE_RSS);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].id, "hm2uyALGisA");
  assert.equal(entries[0].typeHint, "short");
  assert.equal(entries[0].uploadDate, "2026-12-21");
  assert.equal(entries[1].id, "-nrq-KAyi_A");
  assert.equal(entries[1].typeHint, "long");
  assert.equal(entries[1].url, "https://www.youtube.com/watch?v=-nrq-KAyi_A");
});

test("duration helpers match the site ISO format", () => {
  assert.equal(secondsToIso(46), "PT46S");
  assert.equal(secondsToIso(60), "PT1M");
  assert.equal(secondsToIso(572), "PT9M32S");
  assert.equal(clockToIso("12:02"), "PT12M2S");
  assert.equal(clockToIso("10:55"), "PT10M55S");
});

test("absence from the RSS feed is not treated as deletion", () => {
  const kept = missingFromRssIsNotDeletion(["oldVideo12", "hm2uyALGisA"], ["hm2uyALGisA"]);
  assert.deepEqual(kept, ["oldVideo12"]);
});

test("availability stays unknown on transient or inconclusive checks", () => {
  assert.equal(classifyAvailability({ oembedStatus: 200 }), "available");
  assert.equal(classifyAvailability({ oembedStatus: 429 }), "unknown");
  assert.equal(classifyAvailability({ oembedStatus: 503 }), "unknown");
  assert.equal(classifyAvailability({ oembedStatus: null }), "unknown");
  assert.equal(
    classifyAvailability({
      oembedStatus: 404,
      confirmStatus: "LOGIN_REQUIRED",
      confirmReason: "Sign in to confirm you’re not a bot",
    }),
    "unknown",
  );
  assert.equal(
    classifyAvailability({
      oembedStatus: 404,
      confirmStatus: "ERROR",
      confirmReason: "Video unavailable",
    }),
    "unavailable",
  );
  assert.equal(
    classifyAvailability({
      oembedStatus: 403,
      confirmStatus: "ERROR",
      confirmReason: "Video unavailable",
    }),
    "unavailable",
  );
  assert.equal(
    classifyAvailability({
      oembedStatus: 403,
      confirmStatus: "LOGIN_REQUIRED",
      confirmReason: "Private video",
    }),
    "unavailable",
  );
});

test("shortDescription skips subscribe lines and banned copy", () => {
  assert.equal(
    shortDescription("Macaroons", "Subscribe now\n\nCrisp coconut cookies with a chocolate dip."),
    "Crisp coconut cookies with a chocolate dip.",
  );
  assert.equal(shortDescription("Macaroons", "A creamy pesto with 200 calories."), "Macaroons");
});
