import { test } from "node:test";
import assert from "node:assert/strict";
import { joinUrl } from "../src/api.js";

test("pretty permalinks", () => {
  assert.equal(joinUrl("https://s.test/wp-json/better-chat-support/v2/chat/", "conversations/abc/messages?after=5"),
    "https://s.test/wp-json/better-chat-support/v2/chat/conversations/abc/messages?after=5");
  assert.equal(joinUrl("https://s.test/wp-json/better-chat-support/v2/chat/", "conversations"),
    "https://s.test/wp-json/better-chat-support/v2/chat/conversations");
});
test("plain permalinks keep the query out of rest_route", () => {
  assert.equal(joinUrl("https://s.test/index.php?rest_route=/better-chat-support/v2/chat/", "conversations/abc/messages?after=5"),
    "https://s.test/index.php?rest_route=/better-chat-support/v2/chat/conversations/abc/messages&after=5");
  assert.equal(joinUrl("https://s.test/index.php?rest_route=/better-chat-support/v2/chat/", "conversations"),
    "https://s.test/index.php?rest_route=/better-chat-support/v2/chat/conversations");
});
