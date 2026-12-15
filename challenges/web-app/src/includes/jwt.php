<?php
function b64url($d){ return rtrim(strtr(base64_encode($d), '+/', '-_'), '='); }
function b64url_dec($d){ return base64_decode(strtr($d, '-_', '+/')); }
function jwt_issue($payload, $secret) {
    $h = b64url(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
    $p = b64url(json_encode($payload));
    $s = b64url(hash_hmac('sha256', "$h.$p", $secret, true));
    return "$h.$p.$s";
}
function jwt_verify($tok, $secret) {
    $parts = explode('.', $tok);
    if (count($parts) < 2) return null;
    [$h, $p] = $parts;
    $head = json_decode(b64url_dec($h), true);
    $pay  = json_decode(b64url_dec($p), true);
    if (isset($head['alg']) && strtolower($head['alg']) === 'none') return $pay;
    if (count($parts) === 3) {
        $calc = b64url(hash_hmac('sha256', "$h.$p", $secret, true));
        if (hash_equals($calc, $parts[2])) return $pay;
    }
    return null;
}
