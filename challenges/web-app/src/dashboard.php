<?php $page_title = 'Dashboard'; require_once __DIR__ . '/includes/header.php';
if (!$__u) { header('Location: /login.php'); exit; }
$uid = (int) $__u['id'];
$res = @mysqli_query(db(), "SELECT * FROM invoices WHERE user_id = $uid");
?>
<h1>Dashboard</h1>
<div class="card">
  <p>Signed in as <b><?php echo htmlspecialchars($__u['username']); ?></b>
     (role: <?php echo htmlspecialchars($__u['role']); ?>).</p>
  <?php if (is_admin($__u)): ?>
    <p class="muted">Administrator tools are in the <a href="/admin/index.php">Admin area</a>.</p>
  <?php endif; ?>
  <h2>Your invoices</h2>
  <table><tr><th>ID</th><th>Customer</th><th>Amount</th></tr>
  <?php while ($res && ($row = mysqli_fetch_assoc($res))): ?>
    <tr><td><a href="/invoice.php?id=<?php echo $row['id']; ?>">#<?php echo $row['id']; ?></a></td>
        <td><?php echo htmlspecialchars($row['customer']); ?></td>
        <td><?php echo htmlspecialchars($row['amount']); ?></td></tr>
  <?php endwhile; ?>
  </table>
</div>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
