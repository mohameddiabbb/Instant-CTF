<?php $page_title = 'Instant Portal'; require_once __DIR__ . '/includes/header.php'; ?>
<h1>Welcome to the Instant Portal</h1>
<p class="muted">The Instant Academy employee &amp; student portal — licenses, invoices, feedback and tools.</p>
<div class="card">
  <h2>Account</h2>
  <?php if ($__u): ?>
    <p>Signed in as <b><?php echo htmlspecialchars($__u['username']); ?></b>. Go to your <a href="/dashboard.php">dashboard</a>.</p>
  <?php else: ?>
    <p>Please <a href="/login.php">log in</a> to access your dashboard, invoices and profile.</p>
  <?php endif; ?>
</div>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
