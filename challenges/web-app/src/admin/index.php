<?php $page_title = 'Admin'; require_once __DIR__ . '/../includes/header.php';
if (!is_admin($__u)) { http_response_code(403);
    echo '<h1>403 Forbidden</h1><div class="card"><p>This area is restricted to administrators.</p></div>';
    require_once __DIR__ . '/../includes/footer.php'; exit; }
?>
<h1>Administrator area</h1>
<div class="card">
  <p>Welcome, administrator.</p>
  <p class="muted">Internal maintenance key: <code>INSTANT{the_cookie_said_i_was_admin}</code></p>
  <ul><li><a href="/admin/tools.php">Network diagnostics</a></li></ul>
</div>
<?php require_once __DIR__ . '/../includes/footer.php'; ?>
