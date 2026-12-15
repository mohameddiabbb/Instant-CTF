<?php $page_title = 'Link Preview'; require_once __DIR__ . '/includes/header.php';
$url = $_GET['url'] ?? '';
$result = null; $err = null;
if ($url !== '') {
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 5,
                            CURLOPT_FOLLOWLOCATION => true]);
    $result = curl_exec($ch);
    if ($result === false) { $err = 'Could not fetch the URL.'; }
    curl_close($ch);
    if (is_string($result)) $result = substr($result, 0, 4000);
}
?>
<h1>Link preview tool</h1>
<div class="card">
  <form method="get"><label>URL to preview</label>
    <input name="url" value="<?php echo htmlspecialchars($url); ?>" placeholder="https://example.com">
    <button type="submit">Fetch</button></form>
  <?php if ($err): ?><div class="err"><?php echo htmlspecialchars($err); ?></div><?php endif; ?>
  <?php if ($result !== null && $result !== false): ?><h2>Response</h2>
    <pre><?php echo htmlspecialchars($result); ?></pre><?php endif; ?>
</div>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
