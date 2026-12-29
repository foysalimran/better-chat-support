<?php
/**
 * Email notification checks. Mail is captured, never sent.
 *
 *   wp eval-file wp-content/plugins/better-chat-support/tests/integration/notify.php
 *
 * Dev sites only: empties the chat tables before and after.
 */

use ThemeAtelier\BetterChatSupport\Chat\Chat;
use ThemeAtelier\BetterChatSupport\Chat\Notifier;
use ThemeAtelier\BetterChatSupport\Chat\Schema;
use ThemeAtelier\BetterChatSupport\Chat\Settings;
use ThemeAtelier\BetterChatSupport\Chat\Store;
use ThemeAtelier\BetterChatSupport\Chat\VisitorAuth;

require __DIR__ . '/_safety.php';

$failures = 0;
$check = function (bool $ok, string $label) use (&$failures) {
    echo ($ok ? '  ok   ' : '  FAIL ') . $label . "\n";
    $failures += $ok ? 0 : 1;
};
$mail = [];
add_filter('pre_wp_mail', function ($null, $atts) use (&$mail) {
    $mail[] = $atts;
    return true; // Pretend it was sent.
}, 10, 2);
$run = function (int $id, string $side) {
    Notifier::run($id, $side);
};
global $wpdb;

$saved_settings = get_option(Settings::OPTION, null);
update_option(Settings::OPTION, ['enabled' => true, 'notify_agents' => 'all', 'notify_delay' => 2, 'email_visitors' => true]);
wp_unschedule_hook(Notifier::HOOK); // Leftovers from other suites reuse the same ids.
Schema::drop();
Chat::activate();
$admin  = get_users(['role' => 'administrator', 'number' => 1])[0];
$agents = array_map(fn($u) => $u->user_email, get_users(['capability' => 'manage_bcs_chats']));

echo "Schema v2\n";
$cols = $wpdb->get_col('SHOW COLUMNS FROM ' . Schema::table('conversations'));
$check(in_array('agent_notified_id', $cols, true) && in_array('contact_notified_id', $cols, true), 'notification columns exist');

echo "Agent emails\n";
$contact = Store::create_contact(['name' => 'Nadia <script>', 'email' => 'nadia@example.com']);
$started = Store::start_conversation($contact, "Hi <img src=x onerror=alert(1)>\nsecond line", ['source_url' => home_url('/pricing/')]);
$cid     = (int) $started['conversation']['id'];
$next    = wp_next_scheduled(Notifier::HOOK, [$cid, 'agent']);
$check($next && $next >= time() + 100 && $next <= time() + 125, 'a check is scheduled about 2 minutes out');
$check(! wp_next_scheduled(Notifier::HOOK, [$cid, 'contact']), 'no visitor check for a visitor message');

$run($cid, 'agent');
$check(1 === count($mail), 'one email when the check runs');
$m = $mail[0] ?? ['to' => [], 'subject' => '', 'message' => '', 'headers' => []];
$check(array_values((array) $m['to']) == array_values($agents), 'sent to everyone who can answer chats');
$check(false !== strpos($m['subject'], 'New chat from Nadia'), 'subject says new chat: ' . $m['subject']);
$check(false === strpos($m['message'], '<img src=x') && false !== strpos($m['message'], '&lt;img src=x'), 'visitor HTML is escaped in the email');
$check(false === strpos($m['message'], '<script>'), 'visitor name is escaped too');
$check(false !== strpos($m['message'], 'second line') && false !== strpos($m['message'], '<br'), 'line breaks kept');
$check(false !== strpos($m['message'], 'page=mcs-inbox#/inbox?c=' . $cid), 'button links to the conversation in the inbox');
$check(in_array('Reply-To: Nadia <nadia@example.com>', (array) $m['headers'], true), 'Reply-To is the visitor (name already stripped of tags when saved)');

$mail = [];
$run($cid, 'agent');
$check(0 === count($mail), 'running again sends nothing (already emailed)');

Store::add_message($cid, 'contact', 'Anyone?');
Store::add_message($cid, 'contact', 'Hello??');
$run($cid, 'agent');
$check(1 === count($mail) && false !== strpos($mail[0]['subject'], 'New message from'), 'follow-ups batched into one "New message" email');
$check(false !== strpos($mail[0]['message'], 'Anyone?') && false !== strpos($mail[0]['message'], 'Hello??') && false === strpos($mail[0]['message'], 'second line'), 'only the new messages are in it');

$mail = [];
Store::add_message($cid, 'contact', 'Read before the check');
Store::mark_read($cid, 'agent');
$run($cid, 'agent');
$check(0 === count($mail), 'nothing sent if an agent read it in time');

$ed = wp_insert_user(['user_login' => 'bcs_n_ed_' . wp_rand(), 'user_email' => 'agent2@example.com', 'user_pass' => wp_generate_password(), 'role' => 'editor']);
get_role('editor')->add_cap('manage_bcs_chats');
update_option(Settings::OPTION, array_merge(Settings::get(), ['notify_agents' => 'assignee', 'notify_extra' => 'boss@example.com']));
Store::update_conversation($cid, ['assignee_id' => $ed]);
Store::add_message($cid, 'contact', 'For the assignee');
$mail = [];
$run($cid, 'agent');
$check(1 === count($mail) && array_values((array) $mail[0]['to']) === ['agent2@example.com', 'boss@example.com'], 'assignee mode: assignee + extra address only');
update_option(Settings::OPTION, array_merge(Settings::get(), ['notify_agents' => 'off', 'notify_extra' => '']));
Store::add_message($cid, 'contact', 'Nobody hears');
$mail = [];
$run($cid, 'agent');
$check(0 === count($mail), 'notify off: nothing sent');
update_option(Settings::OPTION, array_merge(Settings::get(), ['notify_agents' => 'all']));

echo "Visitor emails\n";
$mail = [];
$reply = Store::add_message($cid, 'agent', 'Here is your answer: https://example.com/a', (int) $admin->ID);
$check((bool) wp_next_scheduled(Notifier::HOOK, [$cid, 'contact']), 'agent reply schedules a visitor check');
$run($cid, 'contact');
$check(1 === count($mail) && ['nadia@example.com'] === array_values((array) $mail[0]['to']), 'unread reply emailed to the visitor');
$conv = Store::get_conversation($cid);
preg_match('/#bcs-chat=([0-9a-f-]{36})\.([a-f0-9]{64})/', $mail[0]['message'] ?? '', $mm);
$check(! empty($mm) && $mm[1] === $conv['uuid'], 'email has a continue link with the conversation id in the # fragment');
$check(! empty($mm) && VisitorAuth::verify($conv, $mm[2]), 'the link key opens the conversation');
$check(! empty($mm) && 0 === strpos($mail[0]['message'], '<!doctype') && false !== strpos($mail[0]['message'], home_url('/pricing/') . '#bcs-chat='), 'link goes back to the page the chat started on');
$check(! VisitorAuth::verify($conv, str_repeat('0', 64)) && ! VisitorAuth::verify(array_merge($conv, ['uuid' => wp_generate_uuid4()]), $mm[2] ?? ''), "the key doesn't work for anything else");

$mail = [];
Store::add_message($cid, 'agent', 'Seen in the widget', (int) $admin->ID);
Store::mark_read($cid, 'contact');
$run($cid, 'contact');
$check(0 === count($mail), 'nothing sent if the visitor saw the reply');
Store::add_message($cid, 'agent', 'note', (int) $admin->ID, true);
$run($cid, 'contact');
$check(0 === count($mail), 'internal notes are never emailed');

update_option(Settings::OPTION, array_merge(Settings::get(), ['email_visitors' => false]));
Store::add_message($cid, 'agent', 'Off', (int) $admin->ID);
$run($cid, 'contact');
$check(0 === count($mail), 'visitor emails off: nothing sent');
update_option(Settings::OPTION, array_merge(Settings::get(), ['email_visitors' => true]));

$anon = Store::start_conversation(Store::create_contact(['name' => 'No email']), 'hi');
Store::add_message((int) $anon['conversation']['id'], 'agent', 'reply', (int) $admin->ID);
$run((int) $anon['conversation']['id'], 'contact');
$check(0 === count($mail), 'no email address: nothing sent');

Store::update_conversation($cid, ['status' => 'spam']);
Store::add_message($cid, 'contact', 'spam');
$run($cid, 'agent');
$check(0 === count($mail), 'spam conversations never notify');

echo "Settings\n";
$s = Settings::sanitize(['notify_agents' => 'bogus', 'notify_delay' => '999', 'notify_extra' => 'a@example.com, not-an-email; b@example.com', 'email_visitors' => '0']);
$check('all' === $s['notify_agents'] && 60 === $s['notify_delay'], 'bad choice ignored, delay capped at 60');
$check('a@example.com, b@example.com' === $s['notify_extra'] && false === $s['email_visitors'], 'extra emails filtered, switch parsed');

// Clean up.
wp_unschedule_hook(Notifier::HOOK);
get_role('editor')->remove_cap('manage_bcs_chats');
require_once ABSPATH . 'wp-admin/includes/user.php';
wp_delete_user($ed);
null === $saved_settings ? delete_option(Settings::OPTION) : update_option(Settings::OPTION, $saved_settings);
Schema::drop();
Chat::activate();

echo $failures ? "\n$failures failed\n" : "\nAll passed\n";
exit($failures ? 1 : 0);
