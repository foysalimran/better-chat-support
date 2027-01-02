<?php
/**
 * REST checks for the live chat API (visitor + inbox).
 *
 *   wp eval-file wp-content/plugins/better-chat-support/tests/integration/rest.php
 *
 * Dev sites only: empties the chat tables before and after.
 */

use ThemeAtelier\BetterChatSupport\Chat\Attachments;
use ThemeAtelier\BetterChatSupport\Chat\Blocklist;
use ThemeAtelier\BetterChatSupport\Chat\Chat;
use ThemeAtelier\BetterChatSupport\Chat\Hours;
use ThemeAtelier\BetterChatSupport\Chat\Schema;
use ThemeAtelier\BetterChatSupport\Chat\Store;
use ThemeAtelier\BetterChatSupport\Chat\Widget;

require __DIR__ . '/_safety.php';

$failures = 0;
$check = function (bool $ok, string $label) use (&$failures) {
    echo ($ok ? '  ok   ' : '  FAIL ') . $label . "\n";
    $failures += $ok ? 0 : 1;
};
$fresh_ip = function () {
    $_SERVER['REMOTE_ADDR'] = '10.' . wp_rand(0, 255) . '.' . wp_rand(0, 255) . '.' . wp_rand(1, 254);
};
/** @return WP_REST_Response */
$call = function (string $method, string $route, array $params = [], array $headers = []) {
    $req = new WP_REST_Request($method, '/better-chat-support/v2' . $route);
    foreach ($headers as $k => $v) {
        $req->set_header($k, $v);
    }
    if ('GET' === $method) {
        $req->set_query_params($params);
    } else {
        $req->set_header('Content-Type', 'application/json');
        $req->set_body(wp_json_encode($params));
    }
    return rest_get_server()->dispatch($req);
};
global $wpdb;
$count = fn($t) => (int) $wpdb->get_var('SELECT COUNT(*) FROM ' . Schema::table($t));

// Fresh tables and a REST server with our routes.
Schema::drop();
Chat::activate();
do_action('rest_api_init', rest_get_server());
wp_set_current_user(0);
$fresh_ip();

echo "Live chat switch\n";
add_filter('better_chat_support_live_chat_enabled', '__return_false', 99);
$r = $call('POST', '/chat/conversations', ['message' => 'Hi']);
$check(404 === $r->get_status(), 'start is refused while live chat is off (404)');
remove_filter('better_chat_support_live_chat_enabled', '__return_false', 99);
add_filter('better_chat_support_live_chat_enabled', '__return_true');

echo "Visitor: start\n";
$check(400 === $call('POST', '/chat/conversations', ['message' => "  \n "])->get_status(), 'blank message is rejected (400)');
$check(400 === $call('POST', '/chat/conversations', ['message' => 'Hi', 'email' => 'not-an-email'])->get_status(), 'bad email is rejected (400)');
$before = $count('conversations');
$r = $call('POST', '/chat/conversations', ['message' => 'buy now', 'website' => 'http://spam.example']);
$check(201 === $r->get_status() && $before === $count('conversations'), 'honeypot gets a fake 201 and stores nothing');

$fresh_ip();
$xss = "<script>alert(1)</script> Hello ✓ 你好 😀\r\nline 2";
$r = $call('POST', '/chat/conversations', ['message' => $xss, 'name' => 'Ana', 'email' => 'ana@example.com', 'page_url' => 'https://evil.example/x']);
$d = $r->get_data();
$check(201 === $r->get_status(), 'valid start returns 201');
$check(isset($d['token']) && (bool) preg_match('/^[a-f0-9]{64}$/', $d['token']), 'token is 64 hex chars');
$check(wp_is_uuid($d['conversation']['id'] ?? '', 4), 'conversation id is a UUID, not the database id');
$check(($d['messages'][0]['body'] ?? '') === "<script>alert(1)</script> Hello ✓ 你好 😀\nline 2", 'body stored as typed (escaped at output), CRLF normalised');
$check(false !== strpos((string) ($r->get_headers()['Cache-Control'] ?? ''), 'no-store'), 'response is marked no-store');
$conv  = Store::get_conversation_by_uuid($d['conversation']['id']);
$uuid  = $conv['uuid'];
$token = $d['token'];
$check('' === (string) $conv['source_url'], 'off-site page_url is dropped');
$check($conv['token_hash'] === hash('sha256', $token) && false === strpos(wp_json_encode($conv), $token), 'only the token hash is stored');

$fresh_ip();
$other = $call('POST', '/chat/conversations', ['message' => 'Second visitor', 'page_url' => home_url('/pricing/')])->get_data();
$check(home_url('/pricing/') === Store::get_conversation_by_uuid($other['conversation']['id'])['source_url'], 'on-site page_url is kept');

echo "Visitor: token checks\n";
$check(403 === $call('GET', "/chat/conversations/$uuid/messages")->get_status(), 'no token → 403');
$check(403 === $call('GET', "/chat/conversations/$uuid/messages", [], ['X-BCS-Token' => str_repeat('a', 64)])->get_status(), 'wrong token → 403');
$check(403 === $call('GET', "/chat/conversations/$uuid/messages", [], ['X-BCS-Token' => $other['token']])->get_status(), "another conversation's token → 403");
$check(403 === $call('GET', '/chat/conversations/' . wp_generate_uuid4() . '/messages', [], ['X-BCS-Token' => $token])->get_status(), 'unknown conversation → same 403');
$r = $call('GET', "/chat/conversations/$uuid/messages", [], ['X-BCS-Token' => $token]);
$check(200 === $r->get_status() && 1 === count($r->get_data()['messages']), 'right token → 200 with 1 message');

echo "Visitor: send\n";
$r = $call('POST', "/chat/conversations/$uuid/messages", ['message' => 'Are you there?'], ['X-BCS-Token' => $token]);
$check(201 === $r->get_status(), 'send returns 201');
$conv = Store::get_conversation((int) $conv['id']);
$check(2 === (int) $conv['unread_agent'] && 'Are you there?' === $conv['preview'], 'unread_agent = 2 and preview updated');
$long = str_repeat('é', Store::MAX_BODY + 50);
$r    = $call('POST', "/chat/conversations/$uuid/messages", ['message' => $long], ['X-BCS-Token' => $token]);
$check(Store::MAX_BODY === mb_strlen($r->get_data()['messages'][0]['body']), 'long body is cut to ' . Store::MAX_BODY . ' characters');
$last_visitor_id = (int) $r->get_data()['messages'][0]['id'];

echo "Inbox: access\n";
$check(401 === $call('GET', '/inbox/conversations')->get_status(), 'logged out → 401');
$sub = wp_insert_user(['user_login' => 'bcs_test_sub_' . wp_rand(), 'user_pass' => wp_generate_password(), 'role' => 'subscriber']);
$ed  = wp_insert_user(['user_login' => 'bcs_test_ed_' . wp_rand(), 'user_pass' => wp_generate_password(), 'role' => 'editor']);
wp_set_current_user($sub);
$check(403 === $call('GET', '/inbox/conversations')->get_status(), 'subscriber → 403');
$admin = get_users(['role' => 'administrator', 'number' => 1])[0]->ID;
wp_set_current_user($admin);

echo "Inbox: list, reply, notes\n";
$r     = $call('GET', '/inbox/conversations');
$items = $r->get_data()['items'];
$check(200 === $r->get_status() && 2 === count($items), 'admin sees 2 open conversations');
$check($items[0]['id'] === (int) $conv['id'], 'newest activity first');
$check(1 === count($call('GET', '/inbox/conversations', ['search' => 'ana@example'])->get_data()['items']), 'search by email');
$check(2 === count($call('GET', '/inbox/conversations', ['assignee' => 'unassigned'])->get_data()['items']), 'both unassigned');
$page1 = $call('GET', '/inbox/conversations', ['limit' => 1])->get_data();
$page2 = $call('GET', '/inbox/conversations', ['limit' => 1, 'before' => $page1['next']])->get_data();
$check(1 === count($page1['items']) && 1 === count($page2['items']) && $page1['items'][0]['id'] !== $page2['items'][0]['id'] && null === $page2['next'], 'cursor paging returns the second page and stops');

$cid = (int) $conv['id'];
$r   = $call('POST', "/inbox/conversations/$cid/messages", ['message' => 'Internal: VIP customer', 'is_internal' => true]);
$check(201 === $r->get_status() && true === $r->get_data()['message']['is_internal'], 'internal note saved');
$r = $call('POST', "/inbox/conversations/$cid/messages", ['message' => 'Hi Ana, how can I help?']);
$check(201 === $r->get_status(), 'agent reply saved');
$conv = Store::get_conversation($cid);
$check((int) $conv['assignee_id'] === $admin, 'replying assigns the conversation to the agent');
$check(0 === (int) $conv['unread_agent'] && 1 === (int) $conv['unread_contact'], 'agent unread cleared, visitor has 1 unread');
$check('Hi Ana, how can I help?' === $conv['preview'], 'note did not change the preview');

wp_set_current_user(0);
$r    = $call('GET', "/chat/conversations/$uuid/messages", ['after' => $last_visitor_id], ['X-BCS-Token' => $token]);
$msgs = $r->get_data()['messages'];
$check(1 === count($msgs) && 'agent' === $msgs[0]['sender'] && 'Hi Ana, how can I help?' === $msgs[0]['body'], 'visitor gets the reply after their last id, never the note');
$check('' !== $msgs[0]['name'] && ! isset($msgs[0]['sender_id']), "visitor sees the agent's first name, not their user id");
$call('POST', "/chat/conversations/$uuid/read", [], ['X-BCS-Token' => $token]);
$check(0 === (int) Store::get_conversation($cid)['unread_contact'], 'visitor read clears unread_contact');

echo "Inbox: status, assignee, poll\n";
wp_set_current_user($admin);
$cursor = Store::now();
$check(400 === $call('PATCH', "/inbox/conversations/$cid", ['assignee_id' => $ed])->get_status(), "can't assign to a user without manage_bcs_chats");
$check(400 === $call('PATCH', "/inbox/conversations/$cid", ['status' => 'deleted'])->get_status(), 'unknown status rejected');
$r = $call('PATCH', "/inbox/conversations/$cid", ['status' => 'resolved']);
$check('resolved' === $r->get_data()['conversation']['status'], 'resolve');
$check(404 === $call('GET', '/inbox/conversations/999999')->get_status(), 'missing conversation → 404');
$poll = $call('GET', '/inbox/poll', ['since' => $cursor])->get_data();
$check(in_array($cid, array_column($poll['conversations'], 'id'), true) && isset($poll['cursor']), 'poll returns the changed conversation and a new cursor');

wp_set_current_user(0);
$fresh_ip();
$call('POST', "/chat/conversations/$uuid/messages", ['message' => 'One more thing'], ['X-BCS-Token' => $token]);
$check('open' === Store::get_conversation($cid)['status'], 'visitor message reopens a resolved conversation');
wp_set_current_user($admin);
$check(2 === $call('GET', '/inbox/poll', ['since' => $cursor])->get_data()['unread_total'], 'unread_total = 2 (1 reopened + 1 never read in the other chat)');
$call('PATCH', "/inbox/conversations/$cid", ['status' => 'spam']);
wp_set_current_user(0);
$before = $count('messages');
$r      = $call('POST', "/chat/conversations/$uuid/messages", ['message' => 'spam spam'], ['X-BCS-Token' => $token]);
$check(201 === $r->get_status() && $before === $count('messages'), 'messages to a spam conversation are silently dropped');

echo "Visitor: rating (3.1)\n";
$fresh_ip();
$rc  = $call('POST', '/chat/conversations', ['message' => 'Rate me'])->get_data();
$ru  = $rc['conversation']['id'];
$rt  = ['X-BCS-Token' => $rc['token']];
$rid = (int) Store::get_conversation_by_uuid($ru)['id'];
$check(null === $rc['conversation']['rating'], 'new conversation has no rating');
$check(409 === $call('POST', "/chat/conversations/$ru/rating", ['rating' => 'good'], $rt)->get_status(), 'open chat can not be rated (409)');
Store::update_conversation($rid, ['status' => 'resolved']);
$check(403 === $call('POST', "/chat/conversations/$ru/rating", ['rating' => 'good'], ['X-BCS-Token' => $token])->get_status(), "another conversation's token → 403");
$check(400 === $call('POST', "/chat/conversations/$ru/rating", ['rating' => 'great'], $rt)->get_status(), 'unknown rating value → 400');
$fired = null;
add_action('better_chat_support_conversation_rated', function ($c, $r) use (&$fired) { $fired = $r; }, 10, 2);
$r = $call('POST', "/chat/conversations/$ru/rating", ['rating' => 'bad', 'comment' => "Slow <b>answer</b>"], $rt);
$check(200 === $r->get_status() && 'bad' === $r->get_data()['conversation']['rating'], 'resolved chat rated bad → 200');
$check(Store::RATING_BAD === (int) Store::get_conversation($rid)['rating'], 'stored as ' . Store::RATING_BAD);
$check('bad' === $fired, 'better_chat_support_conversation_rated fires');
$notes = array_values(array_filter(Store::latest_messages($rid, true), fn($m) => 'system' === $m['sender_type']));
$check(1 === count($notes) && 1 === (int) $notes[0]['is_internal'] && false !== strpos($notes[0]['body'], 'Slow answer') && false === strpos($notes[0]['body'], '<b>'), 'comment saved as an internal note, tags stripped');
$vis = $call('GET', "/chat/conversations/$ru/messages", [], $rt)->get_data();
$check(! array_filter($vis['messages'], fn($m) => 'system' === $m['sender']) && 'bad' === $vis['conversation']['rating'], 'visitor does not see the note; sees the rating');
$check(409 === $call('POST', "/chat/conversations/$ru/rating", ['rating' => 'good'], $rt)->get_status(), 'second rating → 409');
$check(Store::RATING_BAD === (int) Store::get_conversation($rid)['rating'], 'first rating kept');
$prev = get_current_user_id();
wp_set_current_user($admin);
$lr = $call('GET', '/inbox/conversations', ['status' => 'resolved']);
wp_set_current_user($prev);
$ag = array_values(array_filter((array) ($lr->get_data()['items'] ?? []), fn($c) => $c['id'] === $rid));
$check(isset($ag[0]) && 'bad' === $ag[0]['rating'], 'Inbox list shows the rating');
$fresh_ip();
$rc2 = $call('POST', '/chat/conversations', ['message' => 'Rate me too'])->get_data();
Store::update_conversation((int) Store::get_conversation_by_uuid($rc2['conversation']['id'])['id'], ['status' => 'resolved']);
update_option('bcs_chat_settings', array_merge(get_option('bcs_chat_settings', []), ['ask_rating' => false]));
$check(409 === $call('POST', '/chat/conversations/' . $rc2['conversation']['id'] . '/rating', ['rating' => 'good'], ['X-BCS-Token' => $rc2['token']])->get_status(), 'rating turned off → 409');
$check(false === ThemeAtelier\BetterChatSupport\Chat\Widget::config()['rating'], 'widget config says rating is off');
update_option('bcs_chat_settings', array_merge(get_option('bcs_chat_settings', []), ['ask_rating' => true]));

echo "Transcripts (3.1)\n";
$mails = [];
$capture = function ($null, $atts) use (&$mails) { $mails[] = $atts; return true; };
add_filter('pre_wp_mail', $capture, 10, 2);
$fresh_ip();
$tc  = $call('POST', '/chat/conversations', ['message' => 'Transcript please', 'name' => 'Tia'])->get_data();
$tu  = $tc['conversation']['id'];
$tt  = ['X-BCS-Token' => $tc['token']];
$tid = (int) Store::get_conversation_by_uuid($tu)['id'];
Store::add_message($tid, 'agent', 'Here is your answer.', $admin);
Store::add_message($tid, 'agent', 'Secret staff note', $admin, true);
$r = $call('POST', "/chat/conversations/$tu/transcript", [], $tt);
$check(409 === $r->get_status() && 'bcs_no_email' === $r->get_data()['code'], 'no email on file → 409 bcs_no_email');
$check(400 === $call('POST', "/chat/conversations/$tu/transcript", ['email' => 'nope'], $tt)->get_status(), 'bad email → 400');
$r = $call('POST', "/chat/conversations/$tu/transcript", ['email' => 'tia@example.com'], $tt);
$check(200 === $r->get_status() && 1 === count($mails), 'visitor adds an email → 200, one mail');
$m = end($mails);
$check('tia@example.com' === (is_array($m['to']) ? $m['to'][0] : $m['to']), 'sent to the visitor');
$check(false !== strpos($m['message'], 'Transcript please') && false !== strpos($m['message'], 'Here is your answer.'), 'mail has both sides of the chat');
$check(false === strpos($m['message'], 'Secret staff note'), 'internal notes are left out');
$check(false !== strpos($m['message'], '#bcs-chat=' . $tu . '.'), 'mail links back to the chat');
$check('tia@example.com' === Store::get_contact((int) Store::get_conversation($tid)['contact_id'])['email'], 'the email is saved on the contact');
$r = $call('POST', "/chat/conversations/$tu/transcript", [], $tt);
$check(429 === $r->get_status() && 1 === count($mails), 'second request within 10 minutes → 429, no mail');
$r = $call('POST', "/chat/conversations/$tu/transcript", ['email' => 'someone-else@example.com'], $tt);
$check(429 === $r->get_status() && 'tia@example.com' === Store::get_contact((int) Store::get_conversation($tid)['contact_id'])['email'], 'a saved email can not be replaced by the visitor');
$check(403 === $call('POST', "/chat/conversations/$tu/transcript", [], ['X-BCS-Token' => $token])->get_status(), "another conversation's token → 403");
$prev = get_current_user_id();
wp_set_current_user($admin);
$r = $call('POST', "/inbox/conversations/$tid/transcript");
$check(200 === $r->get_status() && 2 === count($mails), 'agent can send one any time from the Inbox');
wp_set_current_user($sub);
$check(403 === $call('POST', "/inbox/conversations/$tid/transcript")->get_status(), 'subscriber can not send from the Inbox');
wp_set_current_user($admin);
$check(409 === $call('POST', '/inbox/conversations/' . (int) Store::get_conversation_by_uuid($rc2['conversation']['id'])['id'] . '/transcript')->get_status(), 'Inbox: no email on file → 409');
$status_events = [];
add_action('better_chat_support_conversation_status_changed', function ($c, $old) use (&$status_events) { $status_events[] = $old . '>' . $c['status']; }, 10, 2);
$call('PATCH', "/inbox/conversations/$tid", ['status' => 'resolved']);
$check(2 === count($mails) && ['open>resolved'] === $status_events, 'resolve with the setting off: status hook fires, no mail');
$call('PATCH', "/inbox/conversations/$tid", ['status' => 'open']);
update_option('bcs_chat_settings', array_merge(get_option('bcs_chat_settings', []), ['transcript_on_resolve' => true]));
$call('PATCH', "/inbox/conversations/$tid", ['status' => 'resolved']);
$check(3 === count($mails), 'resolve with "Email a transcript when resolved" on → one mail');
$call('PATCH', "/inbox/conversations/$tid", ['status' => 'resolved']);
$check(3 === count($mails), 'saving resolved again sends nothing');
update_option('bcs_chat_settings', array_merge(get_option('bcs_chat_settings', []), ['transcript_on_resolve' => false]));
wp_set_current_user($prev);
remove_filter('pre_wp_mail', $capture, 10);

$fresh_ip();
$nr  = $call('POST', '/chat/conversations', ['message' => 'Buy cheap stuff at spam.example'])->get_data();
$nrt = ['X-BCS-Token' => $nr['token']];
$nrid = (int) Store::get_conversation_by_uuid($nr['conversation']['id'])['id'];
$r = $call('POST', "/chat/conversations/{$nr['conversation']['id']}/transcript", ['email' => 'stranger@example.com'], $nrt);
$check(409 === $r->get_status() && 'bcs_no_reply' === $r->get_data()['code'] && '' === Store::get_contact((int) Store::get_conversation($nrid)['contact_id'])['email'], 'no reply from the team yet → 409, nothing sent or saved');
ThemeAtelier\BetterChatSupport\Chat\Store::add_message($nrid, 'bot', 'AI answer', null);
$check('bcs_no_reply' === $call('POST', "/chat/conversations/{$nr['conversation']['id']}/transcript", ['email' => 'stranger@example.com'], $nrt)->get_data()['code'], 'an AI reply alone is not enough');
ThemeAtelier\BetterChatSupport\Chat\Store::add_message($nrid, 'agent', 'Human answer', $admin);
set_transient('bcs_tr_' . $nr['conversation']['id'], 1, 60);
$r = $call('POST', "/chat/conversations/{$nr['conversation']['id']}/transcript", ['email' => 'stranger@example.com'], $nrt);
$check(429 === $r->get_status() && '' === Store::get_contact((int) Store::get_conversation($nrid)['contact_id'])['email'], 'a rate-limited request does not save the email');
delete_transient('bcs_tr_' . $nr['conversation']['id']);

echo "Tags (3.1)\n";
$prev = get_current_user_id();
wp_set_current_user($admin);
$r = $call('PATCH', "/inbox/conversations/$tid", ['tags' => ['Billing', ' refund!! ', 'billing', '', 'Ünïcode tag']]);
$check(200 === $r->get_status() && ['billing', 'refund', 'ünïcode tag'] === $r->get_data()['conversation']['tags'], 'tags are cleaned, lowercased and de-duplicated (' . wp_json_encode($r->get_data()['conversation']['tags'] ?? null) . ')');
$check(',billing,refund,ünïcode tag,' === Store::get_conversation($tid)['tags'], 'stored as ",a,b," for whole-tag matching');
$check(200 === $call('PATCH', "/inbox/conversations/$tid", ['status' => 'open'])->get_status() && 3 === count(Store::tags_from_column(Store::get_conversation($tid)['tags'])), 'a status change keeps the tags');
$other = (int) Store::get_conversation_by_uuid($rc2['conversation']['id'])['id'];
$call('PATCH', "/inbox/conversations/$other", ['tags' => ['billing-question']]);
$ids = fn($q) => array_column($call('GET', '/inbox/conversations', $q + ['status' => 'all'])->get_data()['items'], 'id');
$check([$tid] === $ids(['tag' => 'billing']), 'filter by tag matches whole tags only ("billing" ≠ "billing-question")');
$check([$other] === $ids(['tag' => 'Billing-Question']), 'filter is case-insensitive');
$check([] === $ids(['tag' => 'bill%']), 'LIKE wildcards in the filter are escaped');
$known = $call('GET', '/inbox/tags')->get_data();
$check(! array_diff(['billing', 'refund', 'billing-question'], $known), 'GET /inbox/tags lists the tags used so far');
$r = $call('PATCH', "/inbox/conversations/$tid", ['tags' => array_map(fn($i) => "tag $i", range(1, 15))]);
$check(10 === count($r->get_data()['conversation']['tags']), 'at most 10 tags per chat');
$r = $call('PATCH', "/inbox/conversations/$tid", ['tags' => [str_repeat('é', 40)]]);
$check([str_repeat('é', 30)] === $r->get_data()['conversation']['tags'], 'tags are cut to 30 characters');
$r = $call('PATCH', "/inbox/conversations/$tid", ['tags' => array_map(fn($i) => str_repeat('ü', 29) . $i, range(0, 9))]);
$check(strlen(Store::get_conversation($tid)['tags']) <= 255 && count($r->get_data()['conversation']['tags']) >= 1, 'long multibyte tags still fit the column');
$r = $call('PATCH', "/inbox/conversations/$tid", ['tags' => []]);
$check([] === $r->get_data()['conversation']['tags'] && '' === Store::get_conversation($tid)['tags'], 'an empty list removes all tags');
$vis = $call('GET', "/chat/conversations/$tu", [], $tt)->get_data();
$check(! isset($vis['conversation']['tags']) && false === strpos(wp_json_encode($vis), 'billing'), 'visitors never see tags');
wp_set_current_user($sub);
$check(403 === $call('GET', '/inbox/tags')->get_status() && 403 === $call('PATCH', "/inbox/conversations/$other", ['tags' => ['x']])->get_status(), 'subscriber can not read or set tags');
wp_set_current_user($prev);

echo "Spam: minimum fill time and blocking (3.1)\n";
$fresh_ip();
$r = $call('POST', '/chat/conversations', ['message' => 'too quick', 'elapsed' => 300]);
$check(400 === $r->get_status() && 'bcs_too_fast' === $r->get_data()['code'], 'form sent after 0.3 s → 400 bcs_too_fast');
$check(201 === $call('POST', '/chat/conversations', ['message' => 'took my time', 'elapsed' => 4000])->get_status(), 'form sent after 4 s → 201');
$check(201 === $call('POST', '/chat/conversations', ['message' => 'no timer (prefilled or old widget)'])->get_status(), 'no elapsed value → allowed');
add_filter('better_chat_support_min_fill_time', '__return_zero');
$check(201 === $call('POST', '/chat/conversations', ['message' => 'filter off', 'elapsed' => 10])->get_status(), 'filter set to 0 turns the check off');
remove_filter('better_chat_support_min_fill_time', '__return_zero');
delete_option(Blocklist::OPTION);
$fresh_ip();
$spam_ip = $_SERVER['REMOTE_ADDR'];
$sp  = $call('POST', '/chat/conversations', ['message' => 'buy cheap pills', 'email' => 'Spammer@Example.com'])->get_data();
$spid = (int) Store::get_conversation_by_uuid($sp['conversation']['id'])['id'];
$prev = get_current_user_id();
wp_set_current_user($admin);
$check(false === $call('GET', "/inbox/conversations/$spid")->get_data()['blocked'] && true === $call('GET', "/inbox/conversations/$spid")->get_data()['can_block'], 'Inbox: not blocked yet, can block');
$r = $call('POST', "/inbox/conversations/$spid/block");
$check(200 === $r->get_status() && 'spam' === $r->get_data()['conversation']['status'], 'block → 200, chat moved to spam');
$check(true === $call('GET', "/inbox/conversations/$spid")->get_data()['blocked'], 'Inbox shows the chat as blocked');
$raw = wp_json_encode(get_option(Blocklist::OPTION));
$check(2 === count(get_option(Blocklist::OPTION)) && false === stripos($raw, 'spammer') && false === strpos($raw, $spam_ip), 'two hashed entries (email + client); no email or IP stored');
wp_set_current_user($prev);
$r = $call('POST', '/chat/conversations', ['message' => 'again', 'email' => 'other@example.com']);
$check(201 === $r->get_status() && empty($r->get_data()['token']), 'same client, other email → quiet fake success, no chat');
$fresh_ip();
$r = $call('POST', '/chat/conversations', ['message' => 'again', 'email' => 'spammer@example.COM ']);
$check(201 === $r->get_status() && empty($r->get_data()['token']), 'same email (any case), other client → quiet fake success');
$r = $call('POST', '/chat/conversations', ['message' => 'innocent', 'email' => 'nice@example.com']);
$check(201 === $r->get_status() && ! empty($r->get_data()['token']), 'other visitors are not affected');
$sptoken = ['X-BCS-Token' => $sp['token']];
$call('POST', "/chat/conversations/{$sp['conversation']['id']}/messages", ['message' => 'more spam'], $sptoken);
$check(1 === count(Store::latest_messages($spid, true, 50)), 'messages to the blocked chat are dropped');
wp_set_current_user($admin);
$check(200 === $call('DELETE', "/inbox/conversations/$spid/block")->get_status() && [] === get_option(Blocklist::OPTION), 'unblock removes both entries');
$_SERVER['REMOTE_ADDR'] = $spam_ip;
$check(! empty($call('POST', '/chat/conversations', ['message' => 'back', 'email' => 'spammer@example.com'])->get_data()['token']), 'after unblock the visitor can chat again');
unset($_SERVER['HTTP_X_FORWARDED_FOR'], $_SERVER['HTTP_CF_CONNECTING_IP']);
$_SERVER['REMOTE_ADDR'] = '203.0.113.' . wp_rand(1, 254); // A public address: no proxy in front.
$pb = $call('POST', '/chat/conversations', ['message' => 'abuse'])->get_data();
$call('POST', '/inbox/conversations/' . (int) Store::get_conversation_by_uuid($pb['conversation']['id'])['id'] . '/block');
$_SERVER['HTTP_X_FORWARDED_FOR'] = '1.2.3.' . wp_rand(1, 254);
$check(empty($call('POST', '/chat/conversations', ['message' => 'spoofed'])->get_data()['token']), 'a made-up X-Forwarded-For does not get round an IP block');
unset($_SERVER['HTTP_X_FORWARDED_FOR']);
$_SERVER['REMOTE_ADDR'] = '173.245.48.' . wp_rand(1, 254); // Cloudflare.
$_SERVER['HTTP_CF_CONNECTING_IP'] = '198.51.100.7';
$cfb = $call('POST', '/chat/conversations', ['message' => 'cf abuse'])->get_data();
$call('POST', '/inbox/conversations/' . (int) Store::get_conversation_by_uuid($cfb['conversation']['id'])['id'] . '/block');
$_SERVER['HTTP_CF_CONNECTING_IP'] = '198.51.100.8';
$check(! empty($call('POST', '/chat/conversations', ['message' => 'other cf visitor'])->get_data()['token']), 'behind Cloudflare, blocking one visitor does not block the others');
$_SERVER['HTTP_CF_CONNECTING_IP'] = '198.51.100.7';
$check(empty($call('POST', '/chat/conversations', ['message' => 'cf again'])->get_data()['token']), 'behind Cloudflare, the blocked visitor stays blocked');
$list = get_option(Blocklist::OPTION);
foreach ($list as $k => $v) { if (0 === strpos($k, 'c:')) { $list[$k]['t'] = time() - 8 * DAY_IN_SECONDS; } }
update_option(Blocklist::OPTION, $list, false);
$check(! empty($call('POST', '/chat/conversations', ['message' => 'a week later'])->get_data()['token']), 'IP blocks expire after 7 days');
unset($_SERVER['HTTP_CF_CONNECTING_IP']);
delete_option(Blocklist::OPTION);
$old = Store::start_conversation(Store::create_contact(['name' => 'Legacy']), 'pre-3.1 chat');
$oid = (int) $old['conversation']['id'];
$check(false === $call('GET', "/inbox/conversations/$oid")->get_data()['can_block'] && 409 === $call('POST', "/inbox/conversations/$oid/block")->get_status(), 'a chat with no email and no client key cannot be blocked (409)');
wp_set_current_user($sub);
$check(403 === $call('POST', "/inbox/conversations/$spid/block")->get_status(), 'subscriber can not block');
wp_set_current_user($prev);
delete_option(Blocklist::OPTION);

echo "Files (3.1)\n";
add_filter('better_chat_support_is_uploaded_file', '__return_true');
$many = fn() => 1000;
add_filter('better_chat_support_upload_limit', $many);
$tmpf = function (string $bytes) { $f = wp_tempnam('bcs'); file_put_contents($f, $bytes); return $f; };
$png = function (int $w = 4, int $h = 3) use ($tmpf) { $im = imagecreatetruecolor($w, $h); ob_start(); imagepng($im); return $tmpf(ob_get_clean()); };
$jpg = function () use ($tmpf) { $im = imagecreatetruecolor(2, 2); ob_start(); imagejpeg($im); return $tmpf(ob_get_clean()); };
$up = function (string $route, string $tmp, string $name, array $params = [], array $headers = []) {
    $req = new WP_REST_Request('POST', '/better-chat-support/v2' . $route);
    foreach ($headers as $k => $v) { $req->set_header($k, $v); }
    $req->set_body_params($params);
    $req->set_file_params(['file' => ['name' => $name, 'type' => 'application/octet-stream', 'tmp_name' => $tmp, 'error' => 0, 'size' => filesize($tmp)]]);
    return rest_get_server()->dispatch($req);
};
$fresh_ip();
$fc  = $call('POST', '/chat/conversations', ['message' => 'I have a screenshot'])->get_data();
$fu  = $fc['conversation']['id'];
$ft  = ['X-BCS-Token' => $fc['token']];
$fid = (int) Store::get_conversation_by_uuid($fu)['id'];
$s0  = get_option('bcs_chat_settings', []);
update_option('bcs_chat_settings', array_merge($s0, ['uploads' => false])); // Explicit: the site may have it on.
$check(403 === $up("/chat/conversations/$fu/files", $png(), 'shot.png', [], $ft)->get_status(), 'visitor uploads off by default → 403');
update_option('bcs_chat_settings', array_merge($s0, ['uploads' => true]));
$r = $up("/chat/conversations/$fu/files", $png(4, 3), 'My Shot.png', [], $ft);
$m = $r->get_data()['messages'][0] ?? [];
$f = $m['files']['items'][0] ?? [];
$check(201 === $r->get_status() && 'image/png' === $f['mime'] && 4 === $f['w'] && 3 === $f['h'] && 'My-Shot.png' === $f['name'], 'PNG upload → 201 with name, type and size (' . wp_json_encode($f) . ')');
$check('📎 My-Shot.png' === $m['body'] && true === $m['files']['auto_body'], 'no caption: body is "📎 name", marked automatic');
$row = Store::get_message((int) $m['id']);
$att = Attachments::of($row)[0];
$path = Attachments::path($att);
$check($path && preg_match('#/bcs-chat/\d{4}/\d{2}/[0-9a-f]{32}\.png$#', $path) && file_exists(Attachments::base_dir() . '/.htaccess') && file_exists(Attachments::base_dir() . '/index.php'), 'stored under uploads/bcs-chat/Y/m/<random>.png with deny rules');
$check('📎 My-Shot.png' === Store::get_conversation($fid)['preview'], 'conversation preview shows the file');
$check(false !== strpos($f['url'], "/chat/conversations/$fu/files/{$m['id']}/0"), 'file URL points at the visitor route');
$get = fn($route, $headers = []) => $call('GET', $route, [], $headers);
$r = $get("/chat/conversations/$fu/files/{$m['id']}/0", $ft);
$hd = $r->get_headers();
$check(200 === $r->get_status() && 'image/png' === $hd['Content-Type'] && 'nosniff' === $hd['X-Content-Type-Options'] && false !== strpos($hd['Content-Security-Policy'], 'sandbox') && 0 === strpos($hd['Content-Disposition'], 'inline'), 'download: image type, nosniff, sandbox CSP, inline');
ob_start(); $served = Attachments::serve_file(false, $r, null, null); $bytes = ob_get_clean();
$check(true === $served && $bytes === file_get_contents($path), 'served bytes are the file');
$env = rest_get_server()->envelope_response($r, false);
ob_start(); $eserved = Attachments::serve_file(false, $env, null, null); ob_end_clean();
$check(false === $eserved && false === strpos(wp_json_encode($env->get_data()), Attachments::base_dir()), '?_envelope never shows the file path');
add_filter('better_chat_support_poll_limit', fn() => 1);
$fresh_ip();
$dl = [];
for ($i = 0; $i < 3; $i++) { $dl[] = $get("/chat/conversations/$fu/files/{$m['id']}/0", $ft)->get_status(); }
$check([200, 200, 200] === $dl, 'file downloads have their own limit, not the polling one (' . implode(',', $dl) . ')');
remove_all_filters('better_chat_support_poll_limit');
$check(403 === $get("/chat/conversations/$fu/files/{$m['id']}/0")->get_status(), 'no token → 403');
$check(403 === $get("/chat/conversations/$fu/files/{$m['id']}/0", ['X-BCS-Token' => $token])->get_status(), "another conversation's token → 403");
$check(404 === $get("/chat/conversations/$fu/files/{$m['id']}/5", $ft)->get_status(), 'wrong index → 404');
$check(404 === $get('/chat/conversations/' . $rc2['conversation']['id'] . "/files/{$m['id']}/0", ['X-BCS-Token' => $rc2['token']])->get_status(), "a message from another conversation → 404");
$r = $up("/chat/conversations/$fu/files", $tmpf('%PDF-1.4' . "\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"), 'invoice.pdf', ['message' => 'Here is the invoice'], $ft);
$m2 = $r->get_data()['messages'][0] ?? [];
$check(201 === $r->get_status() && 'application/pdf' === $m2['files']['items'][0]['mime'] && 'Here is the invoice' === $m2['body'] && false === $m2['files']['auto_body'], 'PDF with a caption → body is the caption');
$check(0 === strpos($get("/chat/conversations/$fu/files/{$m2['id']}/0", $ft)->get_headers()['Content-Disposition'], 'attachment'), 'PDF downloads as an attachment, not inline');
$r = $up("/chat/conversations/$fu/files", $jpg(), 'photo.png', [], $ft);
$check(201 === $r->get_status() && 'image/jpeg' === $r->get_data()['messages'][0]['files']['items'][0]['mime'] && 'photo.jpg' === $r->get_data()['messages'][0]['files']['items'][0]['name'], 'a JPEG named .png is stored as photo.jpg');
foreach ([
    ['<?php echo 1;', 'shell.png', 'PHP named .png'],
    ['<?php echo 1;', 'shell.php', '.php file'],
    ['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', 'x.svg', 'SVG'],
    ['<html><script>alert(1)</script></html>', 'x.html', 'HTML'],
    ['just text', 'notes.pdf', 'text named .pdf'],
] as [$bytes, $name, $label]) {
    $r = $up("/chat/conversations/$fu/files", $tmpf($bytes), $name, [], $ft);
    $check(415 === $r->get_status(), "$label → 415 (" . $r->get_status() . ')');
}
$r = $up("/chat/conversations/$fu/files", $tmpf("GIF89a\x01\x00\x01\x00\x00\x00\x00;<?php echo 1; ?>"), 'x.gif', [], $ft);
$gm = $r->get_data()['messages'][0] ?? [];
$check(201 !== $r->get_status() || ('image/gif' === $gm['files']['items'][0]['mime'] && preg_match('#\.gif$#', Attachments::path(Attachments::of(Store::get_message((int) $gm['id']))[0])) && 'image/gif' === $get("/chat/conversations/$fu/files/{$gm['id']}/0", $ft)->get_headers()['Content-Type']), 'a GIF with PHP inside is only ever stored and served as an image (' . $r->get_status() . ')');
$exif = $tmpf(base64_decode('/9j/4AAQSkZJRgABAQAAAQABAAD/4QAiRXhpZgAATU0AKgAAAAgAAQEyAAIAAAAKAAAAGgAAAAAAAAAAAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==') . 'APPENDED-SECRET');
$exif_bytes = file_get_contents($exif); // The upload moves the temp file away.
$r = $up("/chat/conversations/$fu/files", $exif, 'phone.jpg', [], $ft);
$em = $r->get_data()['messages'][0] ?? [];
$ebytes = 201 === $r->get_status() ? file_get_contents(Attachments::path(Attachments::of(Store::get_message((int) $em['id']))[0])) : '';
$check(201 === $r->get_status() && false === strpos($ebytes, 'Exif') && false === strpos($ebytes, 'APPENDED-SECRET'), 'photos are re-saved: EXIF and appended data removed (' . $r->get_status() . ')');
if (class_exists('Imagick')) {
    $ix = $tmpf($exif_bytes);
    $m_ = new ReflectionMethod(Attachments::class, 'reencode_imagick');
    $m_->setAccessible(true);
    $res = $m_->invoke(null, $ix, 'image/jpeg');
    $ib = file_get_contents($ix);
    $check(is_array($res) && 1 === $res['w'] && false === strpos($ib, 'Exif') && false === strpos($ib, 'APPENDED-SECRET'), 'without GD, Imagick strips EXIF and appended data too');
}
$r = $up("/chat/conversations/$fu/files", $png(3000, 1500), 'huge.png', [], $ft);
$check(201 === $r->get_status() && 2560 === $r->get_data()['messages'][0]['files']['items'][0]['w'], 'very large photos are scaled to 2560 px (' . $r->get_status() . ' ' . ($r->get_data()['messages'][0]['files']['items'][0]['w'] ?? $r->get_data()['code'] ?? '') . ')');
add_filter('better_chat_support_upload_types', fn($t) => $t + ['svg' => 'image/svg+xml', 'html' => 'text/html']);
$check(! in_array('image/svg+xml', Attachments::types(), true) && ! in_array('text/html', Attachments::types(), true), 'SVG and HTML can not be allowed through the filter');
remove_all_filters('better_chat_support_upload_types');
add_filter('better_chat_support_upload_max_bytes', fn() => 50);
$r = $up("/chat/conversations/$fu/files", $png(40, 40), 'big.png', [], $ft);
$check(413 === $r->get_status() && 'bcs_too_big' === $r->get_data()['code'], 'over the size limit → 413 (' . $r->get_status() . ')');
remove_all_filters('better_chat_support_upload_max_bytes');
$r = $up("/chat/conversations/$fu/files", $png(), 'x.png', [], []);
$check(403 === $r->get_status(), 'upload without the token → 403');
$fresh_ip();
$req = new WP_REST_Request('POST', "/better-chat-support/v2/chat/conversations/$fu/files");
$req->set_header('X-BCS-Token', $fc['token']);
$check(400 === rest_get_server()->dispatch($req)->get_status(), 'no file → 400');
$prev = get_current_user_id();
wp_set_current_user($admin);
$r = $up("/inbox/conversations/$fid/files", $png(), 'internal.png', ['is_internal' => true]);
$nm = $r->get_data()['message'] ?? [];
$check(201 === $r->get_status() && true === $nm['is_internal'] && false !== strpos($nm['files']['items'][0]['url'], "/inbox/files/{$nm['id']}/0"), 'agent attaches a file to an internal note');
$check(200 === $get("/inbox/files/{$nm['id']}/0")->get_status(), 'agent can download it');
wp_set_current_user($prev);
$check(404 === $get("/chat/conversations/$fu/files/{$nm['id']}/0", $ft)->get_status(), 'visitor can not download a file from an internal note');
$vm = $call('GET', "/chat/conversations/$fu/messages", [], $ft)->get_data()['messages'];
$check(! in_array($nm['id'], array_column($vm, 'id'), true) && count(array_filter($vm, fn($x) => ! empty($x['files']))) >= 6, 'visitor sees their files, none from notes (' . count(array_filter($vm, fn($x) => ! empty($x['files']))) . ')');
wp_set_current_user($admin);
$r = $up("/inbox/conversations/$fid/files", $png(), 'reply.png');
$check(201 === $r->get_status() && false === $r->get_data()['message']['is_internal'], 'agent sends a file as a reply');
wp_set_current_user($sub);
$check(403 === $get("/inbox/files/{$nm['id']}/0")->get_status() && 403 === $up("/inbox/conversations/$fid/files", $png(), 'x.png')->get_status(), 'subscriber can not download or upload in the Inbox');
wp_set_current_user($prev);
remove_filter('better_chat_support_upload_limit', $many);
add_filter('better_chat_support_upload_limit', fn() => 1);
$fresh_ip();
$s = [];
for ($i = 0; $i < 2; $i++) { $s[] = $up("/chat/conversations/$fu/files", $png(), 'r.png', [], $ft)->get_status(); }
$check([201, 429] === $s, 'per-visitor file limit → 429 (' . implode(',', $s) . ')');
remove_all_filters('better_chat_support_upload_limit');
$fresh_ip();
Store::update_conversation($fid, ['status' => 'spam']);
$before = count(Store::latest_messages($fid, true, 100));
$r = $up("/chat/conversations/$fu/files", $png(), 'spam.png', [], $ft);
$check(201 === $r->get_status() && [] === $r->get_data()['messages'] && $before === count(Store::latest_messages($fid, true, 100)), 'spam chat: quiet 201, nothing stored');
$paths = [];
foreach (Store::latest_messages($fid, true, 100) as $row) { foreach (Attachments::of($row) as $a) { $paths[] = Attachments::path($a); } }
$cid = (int) Store::get_conversation($fid)['contact_id'];
Store::set_contact_email($cid, 'files@example.com');
ThemeAtelier\BetterChatSupport\Chat\Privacy::erase('files@example.com');
$check(count($paths) >= 5 && ! array_filter($paths, 'file_exists'), 'privacy erase deletes the files (' . count($paths) . ')');
update_option('bcs_chat_settings', $s0);
remove_filter('better_chat_support_is_uploaded_file', '__return_true');

echo "Departments (3.1)\n";
$s0    = get_option('bcs_chat_settings', []);
$agent = wp_insert_user(['user_login' => 'bcs_test_agent_' . wp_rand(), 'user_email' => 'agent' . wp_rand() . '@example.com', 'user_pass' => wp_generate_password(), 'role' => 'administrator']);
$prev  = get_current_user_id();
wp_set_current_user($admin);
$r = $call('POST', '/chat-settings', ['departments' => [
    ['name' => 'Sales', 'agents' => [$agent, $sub, 999999], 'email' => 'sales@example.com, nope'],
    ['name' => '   '],
    ['id' => 7, 'name' => '<b>Support</b>', 'agents' => [$admin]],
    ['id' => 7, 'name' => 'Billing'],
]]);
$deps = $r->get_data()['departments'];
$check(3 === count($deps) && 'Support' === $deps[1]['name'] && 7 !== $deps[1]['id'], 'departments saved: empty names dropped, HTML stripped, unknown ids not kept (' . wp_json_encode($deps) . ')');
$check([$agent] === $deps[0]['agents'] && 'sales@example.com' === $deps[0]['email'], 'only agents who can answer chats are kept; bad emails dropped');
$check(count(array_unique(array_column($deps, 'id'))) === 3, 'new and duplicate ids get fresh, unique ids');
[$sales, $support, $billing] = array_column($deps, 'id');
$cfg = Widget::config();
$check(3 === count($cfg['departments']) && ['id' => $support, 'name' => 'Support'] === $cfg['departments'][1] && ! isset($cfg['departments'][0]['agents']), 'widget gets ids and names only');
wp_set_current_user($prev);
$fresh_ip();
$d1 = $call('POST', '/chat/conversations', ['message' => 'pricing?', 'department_id' => $sales])->get_data();
$d1id = (int) Store::get_conversation_by_uuid($d1['conversation']['id'])['id'];
$check($sales === (int) Store::get_conversation($d1id)['department_id'], 'chat started in the chosen department');
$d2 = $call('POST', '/chat/conversations', ['message' => 'hello', 'department_id' => 424242])->get_data();
$d2id = (int) Store::get_conversation_by_uuid($d2['conversation']['id'])['id'];
$check(null === Store::get_conversation($d2id)['department_id'], 'unknown department → none');
$check(! isset($d1['conversation']['department_id']), 'visitor response does not expose department ids');
$fresh_ip();
$d3 = $call('POST', '/chat/conversations', ['message' => 'broken', 'department_id' => $support])->get_data();
$d3id = (int) Store::get_conversation_by_uuid($d3['conversation']['id'])['id'];
wp_set_current_user($admin);
$ids = fn($q) => array_column($call('GET', '/inbox/conversations', $q + ['status' => 'open', 'limit' => 100])->get_data()['items'], 'id');
$check(in_array($d1id, $ids(['department' => (string) $sales]), true) && ! in_array($d3id, $ids(['department' => (string) $sales]), true), 'filter by department id');
$mine = $ids(['department' => 'mine']);
$check(in_array($d3id, $mine, true) && in_array($d2id, $mine, true) && ! in_array($d1id, $mine, true), '"mine" = my departments + chats with none (admin is in Support)');
$check(in_array($d2id, $ids(['department' => 'none']), true) && ! in_array($d3id, $ids(['department' => 'none']), true), 'filter "none"');
$dd = $call('GET', '/inbox/departments')->get_data();
$check(3 === count($dd['items']) && [$support] === $dd['mine'], 'GET /inbox/departments lists them and mine');
$r = $call('PATCH', "/inbox/conversations/$d2id", ['department_id' => $billing]);
$check(200 === $r->get_status() && $billing === $r->get_data()['conversation']['department_id'], 'agent moves a chat to another department');
$check(400 === $call('PATCH', "/inbox/conversations/$d2id", ['department_id' => 424242])->get_status(), 'moving to an unknown department → 400');
$check(null === $call('PATCH', "/inbox/conversations/$d2id", ['department_id' => 0])->get_data()['conversation']['department_id'], 'department 0 clears it');
$check($sales === (int) $call('POST', '/chat-settings', ['departments' => $call('GET', '/chat-settings')->get_data()['departments']])->get_data()['departments'][0]['id'], 'saving again keeps existing ids');
$call('PATCH', "/inbox/conversations/$d2id", ['department_id' => $billing]);
$kept = array_slice($call('GET', '/chat-settings')->get_data()['departments'], 0, 2);
$r = $call('POST', '/chat-settings', ['departments' => array_merge($kept, [['name' => 'Refunds']])]);
$refunds = (int) end($r->get_data()['departments'])['id'];
$check($refunds !== $billing && $refunds > max($sales, $support, $billing), "a deleted department's id is never reused (Billing $billing, Refunds $refunds)");
$check(null === Store::get_conversation($d2id)['department_id'] && $sales === (int) Store::get_conversation($d1id)['department_id'], "chats of a deleted department go back to none; others keep theirs");

// Page caches are cleared when the chat settings change (3.1): cached pages carry the widget's settings.
$cleared = ['breeze' => 0, 'litespeed' => 0, 'done' => 0];
$count_breeze = function () use (&$cleared) { $cleared['breeze']++; };
$count_ls     = function () use (&$cleared) { $cleared['litespeed']++; };
$count_done   = function () use (&$cleared) { $cleared['done']++; };
add_action('breeze_clear_all_cache', $count_breeze);
add_action('litespeed_purge_all', $count_ls);
add_action('better_chat_support_page_cache_cleared', $count_done);
$uploads_was = ThemeAtelier\BetterChatSupport\Chat\Settings::get()['uploads'];
$call('POST', '/chat-settings', ['uploads' => ! $uploads_was]);
$check(1 === $cleared['breeze'] && 1 === $cleared['litespeed'] && 1 === $cleared['done'], 'changing a chat setting asks cache plugins to clear their pages ' . wp_json_encode($cleared));
$call('POST', '/chat-settings', ['uploads' => ! $uploads_was]);
$check(1 === $cleared['done'], 'saving without a change clears nothing');
add_filter('better_chat_support_clear_page_cache', '__return_false');
$call('POST', '/chat-settings', ['uploads' => $uploads_was]);
remove_filter('better_chat_support_clear_page_cache', '__return_false');
$check(1 === $cleared['done'] && $uploads_was === ThemeAtelier\BetterChatSupport\Chat\Settings::get()['uploads'], 'the better_chat_support_clear_page_cache filter turns it off (setting still saved)');
remove_action('breeze_clear_all_cache', $count_breeze);
remove_action('litespeed_purge_all', $count_ls);
remove_action('better_chat_support_page_cache_cleared', $count_done);
$agent_email = get_userdata($agent)->user_email;
update_option('bcs_chat_settings', array_merge(get_option('bcs_chat_settings'), ['notify_agents' => 'all', 'notify_extra' => 'boss@example.com']));
$rec = ThemeAtelier\BetterChatSupport\Chat\Notifier::agent_recipients(Store::get_conversation($d1id));
sort($rec);
$expect = [$agent_email, 'boss@example.com', 'sales@example.com'];
sort($expect);
$check($expect === $rec, 'Sales chat emails the Sales agent + its address + the global extra (' . implode(', ', $rec) . ')');
$rec2 = ThemeAtelier\BetterChatSupport\Chat\Notifier::agent_recipients(Store::get_conversation($d2id));
$check(in_array(get_userdata($admin)->user_email, $rec2, true) && in_array($agent_email, $rec2, true), 'chat with no department emails all agents as before');
update_option('bcs_chat_settings', array_merge(get_option('bcs_chat_settings'), ['notify_agents' => 'assignee']));
Store::update_conversation($d1id, ['assignee_id' => $admin]);
$check(in_array(get_userdata($admin)->user_email, ThemeAtelier\BetterChatSupport\Chat\Notifier::agent_recipients(Store::get_conversation($d1id)), true) && ! in_array($agent_email, ThemeAtelier\BetterChatSupport\Chat\Notifier::agent_recipients(Store::get_conversation($d1id)), true), '"assigned agent" mode still emails only the assignee');
update_option('bcs_chat_settings', array_merge(get_option('bcs_chat_settings'), ['departments' => [['id' => 3, 'name' => 'Only', 'agents' => [], 'email' => '']]]));
$check([] === Widget::config()['departments'], 'one department: no choice in the widget');
$fresh_ip();
$d4 = $call('POST', '/chat/conversations', ['message' => 'solo'])->get_data();
$check(3 === (int) Store::get_conversation_by_uuid($d4['conversation']['id'])['department_id'], 'one department: every chat goes there');
wp_set_current_user($sub);
$check(403 === $call('GET', '/inbox/departments')->get_status(), 'subscriber can not list departments');
wp_set_current_user($prev);
update_option('bcs_chat_settings', $s0);
wp_delete_user($agent);

echo "Talk to a person, and the email question (3.2)\n";
wp_set_current_user(0);
$fresh_ip();
add_filter('better_chat_support_live_chat_enabled', '__return_true');
remove_all_filters('better_chat_support_new_conversation_limit');
remove_all_filters('better_chat_support_visitor_conversation'); // Without the Pro add-on, if it is active here.
remove_all_actions('better_chat_support_person_requested');
$r     = $call('POST', '/chat/conversations', ['message' => 'Hi, a question']);
$p     = $r->get_data();
$route = '/chat/conversations/' . $p['conversation']['id'];
$auth  = ['X-BCS-Token' => $p['token']];
$check(false === $p['conversation']['person'] && false === $p['conversation']['ask_email'], 'without an assistant the chat offers neither');
$check(409 === $call('POST', $route . '/person', [], $auth)->get_status(), 'asking for a person is refused when nobody answers automatically');
$check(409 === $call('POST', $route . '/email', ['email' => 'v@example.com'], $auth)->get_status(), 'so is leaving an email address');
$asked = 0;
$offer = function ($data) {
    return array_merge($data, ['person' => true, 'ask_email' => true]);
};
add_filter('better_chat_support_visitor_conversation', $offer);
add_action('better_chat_support_person_requested', function ($c) use (&$asked) {
    $asked++;
    Store::add_message((int) $c['id'], 'bot', 'A person will come.');
});
$check(403 === $call('POST', $route . '/person', [], ['X-BCS-Token' => str_repeat('b', 64)])->get_status() && 0 === $asked, 'a wrong token cannot ask for a person');
$r = $call('POST', $route . '/person', ['after' => $p['messages'][0]['id']], $auth);
$d = $r->get_data();
$check(200 === $r->get_status() && 1 === $asked && ['A person will come.'] === array_column($d['messages'], 'body') && isset($d['conversation']['status']), 'the add-on is told once, and the answer has only the new messages');
$check(400 === $call('POST', $route . '/email', ['email' => 'nope'], $auth)->get_status(), 'a bad email address is refused');
$check(200 === $call('POST', $route . '/email', ['email' => 'visitor@example.com'], $auth)->get_status(), 'an email address is saved');
$contact = Store::get_contact((int) Store::get_conversation_by_uuid($p['conversation']['id'])['contact_id']);
$check('visitor@example.com' === $contact['email'], '…on the contact');
$check(400 === $call('POST', $route . '/email', ['email' => 'other@example.com'], $auth)->get_status() && 'visitor@example.com' === Store::get_contact((int) $contact['id'])['email'], 'and is never replaced');
Store::update_conversation((int) Store::get_conversation_by_uuid($p['conversation']['id'])['id'], ['status' => 'spam']);
$check(200 === $call('POST', $route . '/person', [], $auth)->get_status() && 1 === $asked, 'a chat marked as spam gets a quiet answer');
remove_filter('better_chat_support_visitor_conversation', $offer);
remove_all_actions('better_chat_support_person_requested');

echo "Business hours on the server (3.2)\n";
$at    = function (string $time) {
    return new DateTimeImmutable($time, new DateTimeZone('UTC'));
};
$hours = [];
foreach (['monday', 'tuesday', 'wednesday', 'thursday', 'friday'] as $day) {
    $hours['availablity-' . $day] = ['from' => '09:00', 'to' => '17:00'];
}
$hours['availablity-saturday'] = $hours['availablity-sunday'] = ['from' => '00:00', 'to' => '00:00'];
$keep_format = get_option('time_format');
update_option('time_format', 'H:i');
update_option('bcs_chat_settings', array_merge(ThemeAtelier\BetterChatSupport\Chat\Settings::get(), ['hours' => $hours, 'timezone' => 'Europe/Berlin']));
$check(Hours::is_open($at('2027-01-04 08:00')) && ! Hours::is_open($at('2027-01-04 07:59')) && ! Hours::is_open($at('2027-01-04 16:00')), 'open from 9:00 to 17:00 in Berlin, closed at the end time');
$check('today at 09:00 (CET)' === Hours::back_label($at('2027-01-04 05:00')), 'before opening: today');
$check('tomorrow at 09:00 (CET)' === Hours::back_label($at('2027-01-04 20:00')), 'after closing: tomorrow');
$check('on Monday at 09:00 (CET)' === Hours::back_label($at('2027-01-08 20:00')), 'Friday evening: on Monday, over two closed days');
$check('' === Hours::back_label($at('2027-01-04 10:00')), 'nothing to say while open');
$check('tomorrow at 09:00 (CEST)' === Hours::back_label($at('2027-03-28 12:00')), 'the day the clocks change');
update_option('bcs_chat_settings', array_merge(ThemeAtelier\BetterChatSupport\Chat\Settings::get(), ['hours' => [], 'timezone' => '']));
$check(Hours::is_open($at('2027-01-04 03:00')) && Hours::is_open($at('2027-01-04 23:59:30')), 'no hours set: always open');
$never = array_fill_keys(array_keys($hours), ['from' => '00:00', 'to' => '00:00']);
update_option('bcs_chat_settings', array_merge(ThemeAtelier\BetterChatSupport\Chat\Settings::get(), ['hours' => $never, 'timezone' => '+06:00']));
$check(! Hours::is_open($at('2027-01-04 03:00')) && '' === Hours::back_label($at('2027-01-04 03:00')), 'closed every day: no opening time to promise');
update_option('bcs_chat_settings', array_merge(ThemeAtelier\BetterChatSupport\Chat\Settings::get(), ['hours' => $hours]));
$check('today at 09:00 (UTC+06:00)' === Hours::back_label($at('2027-01-04 01:00')), 'an offset as the time zone');
update_option('time_format', $keep_format);
delete_option('bcs_chat_settings');

echo "Rate limits\n";
$fresh_ip();
add_filter('better_chat_support_new_conversation_limit', fn() => 2);
$s = [];
for ($i = 0; $i < 3; $i++) {
    $s[] = $call('POST', '/chat/conversations', ['message' => "flood $i"])->get_status();
}
$check([201, 201, 429] === $s, 'third new chat from one client in 10 minutes → 429 (' . implode(',', $s) . ')');
$fresh_ip();
$check(201 === $call('POST', '/chat/conversations', ['message' => 'other client'])->get_status(), 'a different client is not affected');

echo "Live chat settings\n";
remove_all_filters('better_chat_support_live_chat_enabled');
delete_option('bcs_chat_settings');
$check(false === Chat::enabled(), 'live chat is off by default');
wp_set_current_user($sub);
$check(403 === $call('GET', '/chat-settings')->get_status(), 'subscriber cannot read chat settings');
wp_set_current_user($admin);
$r = $call('POST', '/chat-settings', ['enabled' => '1', 'whatsapp' => '+880 1712-345678', 'telegram' => '@my_name!', 'ask_name' => 'bogus', 'ask_email' => 'required', 'consent_text' => '<b>I agree</b>', 'evil' => 'x']);
$d = $r->get_data();
$check(200 === $r->get_status() && true === $d['enabled'], 'admin can turn live chat on');
$check('8801712345678' === $d['whatsapp'] && 'my_name' === $d['telegram'], 'WhatsApp keeps digits only, Telegram strips @ and symbols');
$check('optional' === $d['ask_name'] && 'required' === $d['ask_email'], 'invalid choice ignored, valid choice saved');
$check('I agree' === $d['consent_text'] && ! isset($d['evil']), 'consent text stripped of HTML, unknown keys dropped');
$check(true === Chat::enabled(), 'Chat::enabled() follows the setting');
$types = array_column(ThemeAtelier\BetterChatSupport\Chat\Widget::config([])['channels'], 'url', 'type');
$check(($types['whatsapp'] ?? '') === 'https://wa.me/8801712345678' && ($types['telegram'] ?? '') === 'https://t.me/my_name', 'widget gets WhatsApp and Telegram channels');
$check(false === $call('POST', '/chat-settings', ['enabled' => false])->get_data()['enabled'], 'partial save turns live chat off…');
$check('8801712345678' === ThemeAtelier\BetterChatSupport\Chat\Settings::get()['whatsapp'], '…and keeps the others');

echo "Inbox extras\n";
$agents = $call('GET', '/inbox/agents')->get_data();
$me     = array_values(array_filter($agents, fn($a) => $a['me']));
$check(1 === count($me) && $me[0]['id'] === (int) $admin, 'agents list includes me, flagged');
$check(! in_array($ed, array_column($agents, 'id'), true), 'agents list excludes users without the capability');
$second = Store::start_conversation((int) $conv['contact_id'], 'Back again');
$hist   = $call('GET', '/inbox/conversations/' . $second['conversation']['id'])->get_data()['history'];
$check(1 === count($hist) && (int) $conv['id'] === $hist[0]['id'], "conversation shows the contact's earlier conversation");

echo "More limits\n";
add_filter('better_chat_support_live_chat_enabled', '__return_true');
wp_set_current_user(0);
$fresh_ip();
add_filter('better_chat_support_poll_limit', fn() => 3);
$codes = [];
for ($i = 0; $i < 4; $i++) {
    $codes[] = $call('GET', '/chat/conversations/' . wp_generate_uuid4() . '/messages', [], ['X-BCS-Token' => str_repeat('a', 64)])->get_status();
}
$check([403, 403, 403, 429] === $codes, 'token guessing is rate-limited (' . implode(',', $codes) . ')');
remove_all_filters('better_chat_support_poll_limit');
remove_all_filters('better_chat_support_new_conversation_limit');
add_filter('better_chat_support_new_conversation_site_limit', fn() => 2);
$site = [];
foreach ([1, 2, 3] as $i) {
    $fresh_ip(); // A different client each time.
    $site[] = $call('POST', '/chat/conversations', ['message' => "botnet $i"])->get_status();
}
$check(in_array(429, $site, true), 'site-wide ceiling stops many clients together (' . implode(',', $site) . ')');
remove_all_filters('better_chat_support_new_conversation_site_limit');

// Clean up.
wp_set_current_user(0);
require_once ABSPATH . 'wp-admin/includes/user.php';
wp_delete_user($sub);
wp_delete_user($ed);
delete_option('bcs_chat_settings');
wp_unschedule_hook('better_chat_support_notify');
Schema::drop();
Chat::activate();

echo $failures ? "\n$failures failed\n" : "\nAll passed\n";
exit($failures ? 1 : 0);
