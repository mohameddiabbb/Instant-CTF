<?php $page_title = 'Profile'; require_once __DIR__ . '/includes/header.php';
if (!$__u) { header('Location: /login.php'); exit; }
$msg = null; $url = null;
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_FILES['avatar'])) {
    $f = $_FILES['avatar'];
    if ($f['name'] !== '' && $f['error'] === 0) {
        $dest = __DIR__ . '/uploads/' . basename($f['name']);
        if (@move_uploaded_file($f['tmp_name'], $dest)) {
            $url = '/uploads/' . rawurlencode(basename($f['name']));
            $msg = 'Avatar uploaded to ' . $url;
        } else {
            $msg = 'Upload failed.';
        }
    }
}
?>
<h1>Your profile</h1>
<div class="card">
  <p><b><?php echo htmlspecialchars($__u['username']); ?></b>
     — <?php echo htmlspecialchars($__u['email'] ?? ''); ?></p>
  <form method="post" enctype="multipart/form-data">
    <label>Upload an avatar</label><input type="file" name="avatar">
    <button type="submit">Upload</button></form>
  <?php if ($msg): ?><div class="ok"><?php echo htmlspecialchars($msg); ?>
    <?php if ($url): ?> — <a href="<?php echo $url; ?>">view</a><?php endif; ?></div><?php endif; ?>
</div>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
