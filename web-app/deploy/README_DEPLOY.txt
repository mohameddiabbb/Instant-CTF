deploy/user.txt  ->  install to /var/www/user.txt  (www-data's home, OUTSIDE the
served webroot /var/www/html). It must be readable by www-data but NOT fetchable
over HTTP, so it proves RCE rather than a plain GET. See INSTALL_FOR_PRIVESC.md.
