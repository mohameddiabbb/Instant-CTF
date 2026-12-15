<?php $page_title = 'Search'; require_once __DIR__ . '/includes/header.php';
$q = $_GET['q'] ?? '';
setcookie('portal_prefs', 'INSTANT{reflected_and_unescaped}', 0, '/');
?>
<h1>Quick search</h1>
<div class="card">
  <form method="get"><label>Search the portal</label>
    <input name="q" value="<?php echo htmlspecialchars(is_string($q) ? $q : ''); ?>">
    <button type="submit">Go</button></form>
  <?php if (is_string($q) && $q !== ''): ?>
    <p>You searched for: <?php echo $q; ?></p>
  <?php endif; ?>
</div>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
