<?php $page_title = 'Network tools'; require_once __DIR__ . '/../includes/header.php';
if (!is_admin($__u)) { http_response_code(403);
    echo '<h1>403 Forbidden</h1><div class="card"><p>This area is restricted to administrators.</p></div>';
    require_once __DIR__ . '/../includes/footer.php'; exit; }
$out = null; $host = $_POST['host'] ?? '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $out = shell_exec('ping -c 1 ' . $host . ' 2>&1');
}
?>
<h1>Network diagnostics</h1>
<div class="card">
  <form method="post"><label>Host to ping</label>
    <input name="host" value="<?php echo htmlspecialchars($host); ?>" placeholder="127.0.0.1">
    <button type="submit">Ping</button></form>
  <?php if ($out !== null): ?><h2>Output</h2><pre><?php echo htmlspecialchars($out); ?></pre><?php endif; ?>
</div>
<?php require_once __DIR__ . '/../includes/footer.php'; ?>
