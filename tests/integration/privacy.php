<?php
/**
 * Personal data export / erase for chat visitors.
 *
 *   wp eval-file wp-content/plugins/better-chat-support/tests/integration/privacy.php
 */

use ThemeAtelier\BetterChatSupport\Chat\Chat;
use ThemeAtelier\BetterChatSupport\Chat\Privacy;
use ThemeAtelier\BetterChatSupport\Chat\Schema;
use ThemeAtelier\BetterChatSupport\Chat\Store;

require __DIR__ . '/_safety.php';

$failures = 0;
$check = function (bool $ok, string $label) use (&$failures) {
    echo ($ok ? '  ok   ' : '  FAIL ') . $label . "\n";
    $failures += $ok ? 0 : 1;
};
global $wpdb;
Schema::drop();
Chat::activate();
$admin = get_users(['role' => 'administrator', 'number' => 1])[0]->ID;

$ana  = Store::create_contact(['name' => 'Ana', 'email' => 'ana@example.com', 'meta' => ['user_agent' => 'TestBrowser/1.0']]);
$c1   = Store::start_conversation($ana, 'First question', ['source_url' => home_url('/pricing/')]);
Store::add_message((int) $c1['conversation']['id'], 'agent', 'First answer', $admin);
Store::add_message((int) $c1['conversation']['id'], 'agent', 'VIP note', $admin, true);
$c2   = Store::start_conversation($ana, 'Second question');
$bob  = Store::create_contact(['name' => 'Bob', 'email' => 'bob@example.com']);
$c3   = Store::start_conversation($bob, 'Bob asks');

echo "Registration\n";
$check(isset(apply_filters('wp_privacy_personal_data_exporters', [])['better-chat-support']), 'exporter registered with WordPress');
$check(isset(apply_filters('wp_privacy_personal_data_erasers', [])['better-chat-support']), 'eraser registered with WordPress');

echo "Export\n";
$out    = Privacy::export('ana@example.com', 1);
$groups = array_count_values(array_column($out['data'], 'group_id'));
$check(true === $out['done'], 'done on the first page');
$check(1 === ($groups['bcs-contact'] ?? 0) && 2 === ($groups['bcs-conversations'] ?? 0), 'one contact and two conversations exported');
$flat = wp_json_encode($out['data']);
$check(false !== strpos($flat, 'First question') && false !== strpos($flat, 'First answer') && false !== strpos($flat, 'TestBrowser'), 'messages and browser included');
$check(false === strpos($flat, 'VIP note'), 'internal notes are not part of the visitor export');
$check(false === strpos($flat, 'Bob asks'), "another visitor's chats are not included");
$check([] === Privacy::export('nobody@example.com')['data'] && [] === Privacy::export('not-an-email')['data'], 'unknown or invalid email exports nothing');

echo "Erase\n";
$r = Privacy::erase('ana@example.com');
$check(true === $r['items_removed'], 'eraser reports items removed');
$left = (int) $wpdb->get_var($wpdb->prepare('SELECT COUNT(*) FROM %i WHERE contact_id = %d', Schema::table('conversations'), $ana));
$msgs = (int) $wpdb->get_var($wpdb->prepare('SELECT COUNT(*) FROM %i WHERE conversation_id IN (%d, %d)', Schema::table('messages'), $c1['conversation']['id'], $c2['conversation']['id']));
$check(0 === $left && 0 === $msgs && null === Store::get_contact($ana), "Ana's contact, conversations and messages (notes too) are gone");
$check(null !== Store::get_contact($bob) && null !== Store::get_conversation((int) $c3['conversation']['id']), "Bob's data is untouched");
$check(false === Privacy::erase('ana@example.com')['items_removed'], 'erasing again removes nothing');

echo "Policy text\n";
$check(has_action('admin_init', [Privacy::class, 'policy_text']) !== false, 'privacy policy suggestion is registered');

echo $failures ? "\n$failures failed\n" : "\nAll passed\n";
exit($failures ? 1 : 0);
