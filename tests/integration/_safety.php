<?php
/**
 * Shared by the integration suites: refuse production, and keep the site's
 * real chat data. The chat tables are copied before a suite runs and put
 * back afterwards, even if the suite fails or exits early.
 */

use ThemeAtelier\BetterChatSupport\Chat\Schema;

if (! defined('ABSPATH') || ! class_exists(Schema::class)) {
    fwrite(STDERR, "Run with wp eval-file on a site where Better Chat Support is active.\n");
    exit(2);
}
if ('production' === wp_get_environment_type()) {
    fwrite(STDERR, "Refusing to run on a production environment.\n");
    exit(2);
}

(function () {
    global $wpdb;
    $names = ['contacts', 'conversations', 'messages'];
    $saved = [];
    foreach ($names as $n) {
        $table  = Schema::table($n);
        $backup = $wpdb->prefix . 'bcs_testsave_' . $n;
        if ($wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s', $backup)) === $backup) {
            // A previous run died before restoring: its copy is the real data.
            fwrite(STDERR, "Found $backup from an interrupted run; restoring it first.\n");
        } elseif ($wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s', $table)) === $table) {
            $wpdb->query($wpdb->prepare('CREATE TABLE %i AS SELECT * FROM %i', $backup, $table));
        } else {
            continue;
        }
        $saved[$n] = $backup;
    }
    $settings = get_option('bcs_chat_settings', null);

    register_shutdown_function(function () use ($saved, $settings) {
        global $wpdb;
        \ThemeAtelier\BetterChatSupport\Chat\Chat::activate(); // Make sure the tables exist.
        foreach ($saved as $n => $backup) {
            $table = Schema::table($n);
            $cols  = $wpdb->get_col($wpdb->prepare('SHOW COLUMNS FROM %i', $backup));
            $list  = implode(',', array_map(function ($c) { return '`' . str_replace('`', '', $c) . '`'; }, $cols));
            $wpdb->query($wpdb->prepare('DELETE FROM %i', $table));
            $wpdb->query("INSERT INTO `{$table}` ({$list}) SELECT {$list} FROM `{$backup}`"); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Test helper; names come from SHOW COLUMNS and the plugin's own tables.
            $wpdb->query($wpdb->prepare('DROP TABLE %i', $backup));
        }
        null === $settings ? delete_option('bcs_chat_settings') : update_option('bcs_chat_settings', $settings);
        wp_unschedule_hook('better_chat_support_notify');
        fwrite(STDERR, "Chat data and settings restored.\n");
    });
})();
