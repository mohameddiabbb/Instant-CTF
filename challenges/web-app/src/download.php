<?php $page_title = 'Documents'; require_once __DIR__ . '/includes/header.php';
$file = $_GET['file'] ?? '';
$base = __DIR__ . '/docs/';
$content = null; $err = null;
if ($file !== '') {
    $data = @file_get_contents($base . $file);
    if ($data === false) { $err = 'File not found.'; } else { $content = $data; }
}
?>
<h1>Document viewer</h1>
<div class="card">
  <form method="get"><label>File name</label>
    <input name="file" value="<?php echo htmlspecialchars($file); ?>" placeholder="welcome.txt">
    <button type="submit">View</button></form>
  <?php if ($err): ?><div class="err"><?php echo htmlspecialchars($err); ?></div><?php endif; ?>
  <?php if ($content !== null): ?><h2><?php echo htmlspecialchars($file); ?></h2>
    <pre><?php echo htmlspecialchars($content); ?></pre><?php endif; ?>
</div>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
