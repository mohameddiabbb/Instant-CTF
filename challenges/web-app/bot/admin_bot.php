<?php
// Background job: an administrator periodically reviews new feedback. It
// emulates the admin's browser executing any stored script: if a comment
// carries a payload, the admin's session cookie is sent to the URL the payload
// points at (a real attacker would use their own listener). Falls back to the
// local collector only when no destination URL is present.
require_once __DIR__ . '/../src/includes/db_config.php';
$ADMIN_COOKIE = 'session=INSTANT{stored_xss_ate_the_admin_cookie}';
$BASE = getenv('PORTAL_BASE') ?: 'http://127.0.0.1';

function visit($u) {
    $ch = curl_init($u);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 4,
                            CURLOPT_FOLLOWLOCATION => true]);
    curl_exec($ch);
    curl_close($ch);
}

while (true) {
    $c = @mysqli_connect($DB_HOST, $DB_USER, $DB_PASS, $DB_NAME);
    if ($c) {
        $res = @mysqli_query($c, "SELECT id, message FROM feedback WHERE reviewed = 0");
        while ($res && ($row = mysqli_fetch_assoc($res))) {
            $m = $row['message'];
            $looks_active = (stripos($m, '<script') !== false)
                || (stripos($m, 'onerror') !== false)
                || (stripos($m, 'onload') !== false)
                || (stripos($m, 'document.cookie') !== false);
            if ($looks_active) {
                if (preg_match('~https?://[^\s\'"<>()]+~i', $m, $mm)) {
                    $t = $mm[0];
                    $sep = (strpos($t, '?') !== false) ? '&' : '?';
                    visit($t . $sep . 'c=' . rawurlencode($ADMIN_COOKIE));
                } else {
                    visit($BASE . '/collector.php?c=' . rawurlencode($ADMIN_COOKIE));
                }
            }
            @mysqli_query($c, "UPDATE feedback SET reviewed = 1 WHERE id = " . (int)$row['id']);
        }
        mysqli_close($c);
    }
    sleep(12);
}
