<?php
$log = sys_get_temp_dir() . '/collector.log';
if (isset($_GET['c'])) {
    @file_put_contents($log, date('c') . '  ' . $_GET['c'] . "\n", FILE_APPEND);
    header('Content-Type: image/gif');
    echo base64_decode('R0lGODlhAQABAAAAACwAAAAAAQABAAA=');
    exit;
}
header('Content-Type: text/plain');
echo is_file($log) ? file_get_contents($log) : "(empty)\n";
