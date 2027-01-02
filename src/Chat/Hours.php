<?php

/**
 * Live chat business hours on the server: are we open, and when are we back?
 * Same rules as the chat window (widget/src/hours.js).
 *
 * @package better-chat-support
 * @since   3.2.0
 */

namespace ThemeAtelier\BetterChatSupport\Chat;

use DateTimeImmutable;
use DateTimeZone;

if (! defined('ABSPATH')) {
    exit;
}

class Hours
{
    public static function zone(): DateTimeZone
    {
        $name = (string) Settings::get()['timezone'];
        if ('' !== $name) {
            try {
                return new DateTimeZone($name);
            } catch (\Exception $e) {
                // An unknown name: use the site's time zone.
                return wp_timezone();
            }
        }
        return wp_timezone();
    }

    /** @return array{0:int,1:int}|null Opening and closing time of a day in minutes, or null when closed all day. */
    private static function range(DateTimeImmutable $day): ?array
    {
        $hours = (array) Settings::get()['hours'];
        $set   = $hours['availablity-' . strtolower($day->format('l'))] ?? [];
        $from  = self::minutes((string) ($set['from'] ?? '') ?: '00:00');
        $to    = self::minutes((string) ($set['to'] ?? '') ?: '23:59');
        if (1439 === $to) {
            $to = 1440; // 23:59 means "until midnight".
        }
        return $to > $from ? [$from, $to] : null;
    }

    private static function minutes(string $time): int
    {
        return 60 * (int) substr($time, 0, 2) + (int) substr($time, 3, 2);
    }

    public static function is_open(?DateTimeImmutable $now = null): bool
    {
        $now   = ($now ?: new DateTimeImmutable('now'))->setTimezone(self::zone());
        $range = self::range($now);
        $at    = 60 * (int) $now->format('G') + (int) $now->format('i');
        return null !== $range && $at >= $range[0] && $at < $range[1];
    }

    /** The next opening time, or null when no day has hours. */
    public static function next_open(?DateTimeImmutable $now = null): ?DateTimeImmutable
    {
        $now = ($now ?: new DateTimeImmutable('now'))->setTimezone(self::zone());
        for ($i = 0; $i <= 7; $i++) {
            $day   = $now->modify("+{$i} day");
            $range = self::range($day);
            if (null === $range) {
                continue;
            }
            $open = $day->setTime(intdiv($range[0], 60), $range[0] % 60);
            if ($open > $now) {
                return $open;
            }
        }
        return null;
    }

    /** "today at 9:00 am (CET)", "tomorrow at …" or "on Monday at …"; '' when open or never open. */
    public static function back_label(?DateTimeImmutable $now = null): string
    {
        $now  = ($now ?: new DateTimeImmutable('now'))->setTimezone(self::zone());
        $open = self::is_open($now) ? null : self::next_open($now);
        if (! $open) {
            return '';
        }
        $zone = $open->format('T');
        if (! preg_match('/^[A-Z]{2,5}$/', $zone)) {
            $zone = 'UTC' . $open->format('P'); // A zone without a name, like +06:00.
        }
        $time = wp_date((string) get_option('time_format', 'H:i'), $open->getTimestamp(), $open->getTimezone()) . ' (' . $zone . ')';
        if ($open->format('Y-m-d') === $now->format('Y-m-d')) {
            /* translators: %s: time, e.g. "9:00 am (CET)" */
            return sprintf(__('today at %s', 'better-chat-support'), $time);
        }
        if ($open->format('Y-m-d') === $now->modify('+1 day')->format('Y-m-d')) {
            /* translators: %s: time, e.g. "9:00 am (CET)" */
            return sprintf(__('tomorrow at %s', 'better-chat-support'), $time);
        }
        /* translators: 1: day of the week, 2: time, e.g. "9:00 am (CET)" */
        return sprintf(__('on %1$s at %2$s', 'better-chat-support'), wp_date('l', $open->getTimestamp(), $open->getTimezone()), $time);
    }
}
