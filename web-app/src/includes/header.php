<?php require_once __DIR__ . '/db.php'; $__u = current_user(); ?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?php echo isset($page_title) ? htmlspecialchars($page_title) : 'Instant Portal'; ?></title>
<link rel="stylesheet" href="/assets/style.css">
</head>
<body>
<header>
  <a class="brand" href="/index.php">Instant<span>Portal</span></a>
  <nav>
    <a href="/products.php">Products</a>
    <a href="/search.php">Search</a>
    <a href="/feedback.php">Feedback</a>
    <a href="/fetch.php">Link Preview</a>
    <a href="/download.php">Documents</a>
    <?php if ($__u): ?>
      <a href="/dashboard.php">Dashboard</a>
      <a href="/profile.php">Profile</a>
      <?php if (is_admin($__u)): ?><a href="/admin/index.php">Admin</a><?php endif; ?>
      <a href="/logout.php">Logout (<?php echo htmlspecialchars($__u['username']); ?>)</a>
    <?php else: ?>
      <a href="/login.php">Login</a>
    <?php endif; ?>
  </nav>
</header>
<main>
