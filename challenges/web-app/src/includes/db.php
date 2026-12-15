<?php
require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/db_config.php';

function db() {
    global $DB_HOST, $DB_NAME, $DB_USER, $DB_PASS;
    static $conn = null;
    if ($conn === null) {
        $conn = @mysqli_connect($DB_HOST, $DB_USER, $DB_PASS, $DB_NAME);
        if (!$conn) {
            error_log('[portal] db connect failed: ' . mysqli_connect_error());
            portal_error_page(503);
            exit;
        }
    }
    return $conn;
}

function current_user() {
    if (!isset($_COOKIE['uid'])) return null;
    $uid = (int) $_COOKIE['uid'];
    $res = @mysqli_query(db(), "SELECT * FROM users WHERE id = $uid");
    $row = $res ? mysqli_fetch_assoc($res) : null;
    if (!$row) return null;
    if (isset($_COOKIE['role']) && $_COOKIE['role'] !== '') {
        $row['role'] = $_COOKIE['role'];
    }
    return $row;
}

function is_admin($u) { return $u && isset($u['role']) && $u['role'] === 'admin'; }

function login_user($row) {
    setcookie('uid', $row['id'], 0, '/');
    setcookie('role', $row['role'], 0, '/');
}
function logout_user() {
    setcookie('uid', '', time() - 3600, '/');
    setcookie('role', '', time() - 3600, '/');
}
