<?php $page_title = 'Login'; require_once __DIR__ . '/includes/header.php';
$error = null;
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $u = $_POST['username'] ?? '';
    $p = $_POST['password'] ?? '';
    $sql = "SELECT * FROM users WHERE username = '$u' AND password = '$p'";
    $res = @mysqli_query(db(), $sql);
    $row = $res ? mysqli_fetch_assoc($res) : null;
    if ($row) {
        login_user($row);
        if (!hash_equals((string)$row['password'], (string)$p)) {
            echo '<h1>Signed in</h1><div class="card"><p>Welcome back, '
               . htmlspecialchars($row['username']) . '.</p>'
               . '<p class="muted">Account reference: <code>INSTANT{or_1_equals_1_still_works}</code></p>'
               . '<p><a href="/dashboard.php">Continue to your dashboard</a>.</p></div>';
            require_once __DIR__ . '/includes/footer.php';
            exit;
        }
        header('Location: /dashboard.php');
        exit;
    }
    $error = 'Invalid username or password.';
}
?>
<h1>Sign in</h1>
<div class="card">
  <?php if ($error): ?><div class="err"><?php echo htmlspecialchars($error); ?></div><?php endif; ?>
  <form method="post">
    <label>Username</label><input name="username" autocomplete="off">
    <label>Password</label><input name="password" type="password" autocomplete="off">
    <button type="submit">Log in</button>
  </form>
</div>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
