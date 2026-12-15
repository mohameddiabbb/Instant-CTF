<?php
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
header('Content-Type: text/plain');
if ($path === '/admin' || $path === '/admin/') {
    echo "Instant internal admin API\n";
    echo "INSTANT{localhost_was_never_safe}\n";
    exit;
}
echo "Instant internal metadata service\n";
echo "INSTANT{the_server_fetched_itself}\n";
