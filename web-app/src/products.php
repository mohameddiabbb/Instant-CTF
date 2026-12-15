<?php $page_title = 'Products'; require_once __DIR__ . '/includes/header.php';
$q = $_GET['q'] ?? '';
$sql = "SELECT id, name, price FROM products WHERE name LIKE '%$q%'";
$res = @mysqli_query(db(), $sql);
?>
<h1>Product catalogue</h1>
<div class="card">
  <form method="get"><label>Search products</label>
    <input name="q" value="<?php echo htmlspecialchars(is_string($q) ? $q : ''); ?>" placeholder="license">
    <button type="submit">Search</button></form>
  <?php if ($res === false): ?>
    <div class="err">Database error: <?php echo htmlspecialchars(mysqli_error(db())); ?></div>
  <?php else: ?>
    <table><tr><th>ID</th><th>Name</th><th>Price</th></tr>
    <?php while ($row = mysqli_fetch_assoc($res)): ?>
      <tr><td><?php echo htmlspecialchars($row['id']); ?></td>
          <td><?php echo htmlspecialchars($row['name']); ?></td>
          <td><?php echo htmlspecialchars($row['price']); ?></td></tr>
    <?php endwhile; ?></table>
  <?php endif; ?>
</div>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
