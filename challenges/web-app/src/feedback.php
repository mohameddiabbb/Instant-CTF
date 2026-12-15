<?php $page_title = 'Feedback'; require_once __DIR__ . '/includes/header.php';
$saved = false;
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $author = $__u ? $__u['username'] : 'anon';
    $message = $_POST['message'] ?? '';
    $stmt = mysqli_prepare(db(), "INSERT INTO feedback (author, message, reviewed) VALUES (?, ?, 0)");
    mysqli_stmt_bind_param($stmt, 'ss', $author, $message);
    mysqli_stmt_execute($stmt);
    $saved = true;
}
$res = @mysqli_query(db(), "SELECT * FROM feedback ORDER BY id DESC LIMIT 25");
?>
<h1>Feedback</h1>
<div class="card">
  <?php if ($saved): ?><div class="ok">Thanks! An administrator will review your feedback shortly.</div><?php endif; ?>
  <form method="post"><label>Leave feedback</label>
    <textarea name="message" rows="3"></textarea>
    <button type="submit">Submit</button></form>
</div>
<div class="card"><h2>Recent feedback</h2>
  <?php while ($res && ($row = mysqli_fetch_assoc($res))): ?>
    <p><b><?php echo htmlspecialchars($row['author']); ?>:</b> <?php echo $row['message']; ?></p>
  <?php endwhile; ?>
</div>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
