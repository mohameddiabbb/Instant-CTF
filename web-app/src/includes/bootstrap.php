<?php
// Runtime setup: log errors server-side, do not render them to the client.
error_reporting(E_ALL);
ini_set('display_errors', '0');
ini_set('log_errors', '1');
if (function_exists('mysqli_report')) { mysqli_report(MYSQLI_REPORT_OFF); }

function portal_error_page($code = 500) {
    if (!headers_sent()) http_response_code($code);
    echo "<!doctype html><html><head><meta charset=\"utf-8\">"
       . "<title>Instant Portal</title></head><body style=\"font-family:sans-serif;"
       . "background:#0f1420;color:#e6edf7;padding:40px\">"
       . "<h1>Something went wrong</h1>"
       . "<p>The request could not be completed. Please try again.</p>"
       . "</body></html>";
}
set_exception_handler(function ($e) {
    error_log('[portal] uncaught exception: ' . $e->getMessage());
    portal_error_page(500);
});
