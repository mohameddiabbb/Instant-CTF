<?php $page_title = 'API Access'; require_once __DIR__ . '/includes/header.php';
require_once __DIR__ . '/includes/jwt.php';
$JWT_SECRET = 'secret';
if ($__u && !isset($_COOKIE['api_token'])) {
    setcookie('api_token', jwt_issue(['user' => $__u['username'], 'role' => $__u['role']], $JWT_SECRET), 0, '/');
}
$tok = $_COOKIE['api_token'] ?? '';
$pay = $tok ? jwt_verify($tok, $JWT_SECRET) : null;
?>
<h1>Portal API access</h1>
<div class="card">
  <p class="muted">Your API token is stored in the <code>api_token</code> cookie.</p>
  <?php if ($pay && ($pay['role'] ?? '') === 'admin'): ?>
    <h2>Response</h2>
    <pre>{
  "status": "ok",
  "role": "admin",
  "api_key": "INSTANT{alg_none_is_not_a_signature}"
}</pre>
  <?php else: ?>
    <p>Current token role: <b><?php echo htmlspecialchars($pay['role'] ?? '(none)'); ?></b>.
       This endpoint requires an admin token.</p>
  <?php endif; ?>
</div>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
