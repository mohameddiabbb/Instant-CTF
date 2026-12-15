<?php $page_title = 'Invoice'; require_once __DIR__ . '/includes/header.php';
if (!$__u) { header('Location: /login.php'); exit; }
$id = (int) ($_GET['id'] ?? 0);
$res = @mysqli_query(db(), "SELECT * FROM invoices WHERE id = $id");
$inv = $res ? mysqli_fetch_assoc($res) : null;
?>
<h1>Invoice #<?php echo $id; ?></h1>
<div class="card">
  <?php if (!$inv): ?><p>No such invoice.</p><?php else: ?>
    <table>
      <tr><th>Customer</th><td><?php echo htmlspecialchars($inv['customer']); ?></td></tr>
      <tr><th>Amount</th><td><?php echo htmlspecialchars($inv['amount']); ?></td></tr>
      <tr><th>Notes</th><td><?php echo htmlspecialchars($inv['notes']); ?></td></tr>
    </table>
  <?php endif; ?>
</div>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
