<?php
/**
 * Integration checks for the live chat foundation.
 *
 * Run against a dev site with the free plugin active:
 *   wp eval-file wp-content/plugins/better-chat-support/tests/integration/run.php
 *
 * Exits non-zero on failure. Drops and recreates the chat tables, so only
 * run it on a development site.
 */

use ThemeAtelier\BetterChatSupport\Chat\Schema;
use ThemeAtelier\BetterChatSupport\Chat\Capabilities;
use ThemeAtelier\BetterChatSupport\Chat\Chat;

require __DIR__ . '/_safety.php';

$failures = 0;
$check = function (bool $ok, string $label) use (&$failures) {
    echo ($ok ? '  ok   ' : '  FAIL ') . $label . "\n";
    if (! $ok) {
        $failures++;
    }
};
global $wpdb;
$exists = fn($t) => $wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s', $wpdb->esc_like($t))) === $t;
$indexes = fn($t) => array_unique(wp_list_pluck($wpdb->get_results("SHOW INDEX FROM `$t`"), 'Key_name'));

echo "Schema\n";
Schema::drop();
$check(! Schema::is_current(), 'drop clears the version');
Chat::activate();
foreach (Schema::tables() as $t) {
    $check($exists($t), "table $t exists");
}
$check(Schema::is_current(), 'version stored after install');
$check('yes' === $wpdb->get_var($wpdb->prepare("SELECT autoload FROM {$wpdb->options} WHERE option_name = %s", Schema::OPTION_VERSION)) || 'on' === $wpdb->get_var($wpdb->prepare("SELECT autoload FROM {$wpdb->options} WHERE option_name = %s", Schema::OPTION_VERSION)), 'version option is autoloaded');

$conv_idx = $indexes(Schema::table('conversations'));
foreach (['PRIMARY', 'uuid', 'status_last', 'assignee_status', 'contact_id', 'updated_at'] as $i) {
    $check(in_array($i, $conv_idx, true), "conversations index $i");
}
$check(in_array('conversation_id', $indexes(Schema::table('messages')), true), 'messages index conversation_id');

// Running again must not change anything or error.
$wpdb->last_error = '';
delete_option(Schema::OPTION_VERSION);
Schema::maybe_upgrade();
$check('' === $wpdb->last_error && Schema::is_current(), 'second install is a clean no-op');

echo "Round trip\n";
$now = current_time('mysql', true);
$wpdb->insert(Schema::table('contacts'), ['uuid' => wp_generate_uuid4(), 'name' => 'Test', 'first_seen' => $now, 'last_seen' => $now]);
$contact_id = (int) $wpdb->insert_id;
$wpdb->insert(Schema::table('conversations'), ['uuid' => wp_generate_uuid4(), 'contact_id' => $contact_id, 'created_at' => $now, 'updated_at' => $now]);
$conv_id = (int) $wpdb->insert_id;
$wpdb->insert(Schema::table('messages'), ['conversation_id' => $conv_id, 'sender_type' => 'contact', 'body' => 'Hello ✓ 你好 😀', 'created_at' => $now]);
$check('Hello ✓ 你好 😀' === $wpdb->get_var($wpdb->prepare('SELECT body FROM ' . Schema::table('messages') . ' WHERE conversation_id = %d', $conv_id)), 'message body keeps unicode and emoji');
$check('open' === $wpdb->get_var($wpdb->prepare('SELECT status FROM ' . Schema::table('conversations') . ' WHERE id = %d', $conv_id)), 'conversation defaults to open');

echo "Capability\n";
$check(get_role('administrator')->has_cap(Capabilities::MANAGE_CHATS), 'administrator can manage chats');
$check(! get_role('editor') || ! get_role('editor')->has_cap(Capabilities::MANAGE_CHATS), 'editor cannot by default');
Capabilities::revoke();
$check(! get_role('administrator')->has_cap(Capabilities::MANAGE_CHATS), 'revoke removes it');
Capabilities::maybe_grant();
$check(get_role('administrator')->has_cap(Capabilities::MANAGE_CHATS), 'maybe_grant restores it after an update');

echo "Widget config\n";
// Live chat has its own settings since beta.3; save them the way the settings page does.
update_option(
    ThemeAtelier\BetterChatSupport\Chat\Settings::OPTION,
    ThemeAtelier\BetterChatSupport\Chat\Settings::sanitize(['enabled' => true, 'messenger' => 'My Page', 'color' => 'not-a-color', 'greeting' => '<b>Hello</b> there'])
);
$cfg = ThemeAtelier\BetterChatSupport\Chat\Widget::config();
$check(0 === strpos($cfg['restUrl'], rest_url('better-chat-support/v2/chat/')), 'restUrl points at the chat API');
$check('https://m.me/My%20Page' === ($cfg['channels'][0]['url'] ?? ''), 'Messenger channel built from opt-fbid and URL-encoded');
$check('#0084ff' === $cfg['color'], 'invalid color falls back to the default');
$check('Hello there' === $cfg['greeting'], 'greeting has HTML stripped');
$check(false === strpos(wp_json_encode($cfg), 'nonce') && ! isset($cfg['user']), 'config holds nothing user-specific (page-cache safe)');
$check(true === $cfg['dataLayer'], 'dataLayer events on by default');
add_filter('better_chat_support_datalayer', '__return_false');
$check(false === ThemeAtelier\BetterChatSupport\Chat\Widget::config()['dataLayer'], 'better_chat_support_datalayer filter turns dataLayer events off');
remove_filter('better_chat_support_datalayer', '__return_false');
add_filter('better_chat_support_widget_config', function ($c) { $c['title'] = 'Filtered'; return $c; });
$check('Filtered' === ThemeAtelier\BetterChatSupport\Chat\Widget::config([])['title'], 'better_chat_support_widget_config filter applies');

echo "Upgrade path\n";
$keys   = ['better_chat_support_version', 'mcs-opt', 'bcs_chat_settings'];
$backup = [];
foreach ($keys as $k) {
    $backup[$k] = get_option($k, '__absent__');
}
update_option('better_chat_support_version', '2.6.4');
delete_option('bcs_chat_settings');
Chat::activate();
$check(false === ThemeAtelier\BetterChatSupport\Chat\Chat::enabled(), 'upgrade from 2.x: live chat stays off');
foreach ($keys as $k) {
    delete_option($k);
}
Chat::activate();
$check(true === ThemeAtelier\BetterChatSupport\Chat\Chat::enabled(), 'fresh install: live chat starts on');
update_option('bcs_chat_settings', ['enabled' => false]);
Chat::activate();
$check(false === ThemeAtelier\BetterChatSupport\Chat\Chat::enabled(), 'reactivating never overrides a saved choice');
foreach ($backup as $k => $v) {
    '__absent__' === $v ? delete_option($k) : update_option($k, $v);
}

// Leave a clean install behind.
Schema::drop();
Chat::activate();

echo $failures ? "\n$failures failed\n" : "\nAll passed\n";
exit($failures ? 1 : 0);
