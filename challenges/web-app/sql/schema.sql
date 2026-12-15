-- Instant Portal schema + seed. Re-runnable (drops tables first).
-- DELIBERATELY VULNERABLE TRAINING DATA -- not real accounts.
CREATE DATABASE IF NOT EXISTS instant_portal CHARACTER SET utf8mb4;
USE instant_portal;

DROP TABLE IF EXISTS vault;
DROP TABLE IF EXISTS app_secrets;
DROP TABLE IF EXISTS feedback;
DROP TABLE IF EXISTS invoices;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  username VARCHAR(64),
  password VARCHAR(255),      -- plaintext/weak on purpose (W7)
  pw_md5   VARCHAR(64),       -- weak unsalted MD5 for the "crack the hash" step
  role VARCHAR(16),
  email VARCHAR(128)
);

-- password column is cleartext for simplicity; pw_md5 is the crackable hash.
INSERT INTO users (username, password, pw_md5, role, email) VALUES
  ('admin',  'Sup3rSecret!Admin', MD5('Sup3rSecret!Admin'), 'admin', 'admin@instant.local'),
  ('alice',  'password123',       MD5('password123'),       'user',  'alice@instant.local'),
  ('bob',    'letmein',           MD5('letmein'),           'user',  'bob@instant.local'),
  ('guest',  'guest',             MD5('guest'),             'user',  'guest@instant.local');

CREATE TABLE products (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(128),
  price VARCHAR(32)
);
INSERT INTO products (name, price) VALUES
  ('Instant Starter License', '$29'),
  ('Instant Pro License', '$99'),
  ('Instant Enterprise License', '$499'),
  ('Instant Support Pack', '$149'),
  ('Instant Training Credits', '$49');

CREATE TABLE invoices (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT,
  customer VARCHAR(128),
  amount VARCHAR(32),
  notes TEXT
);
-- Invoice 1 belongs to admin and holds the IDOR flag (W4).
INSERT INTO invoices (user_id, customer, amount, notes) VALUES
  (1, 'Instant HQ (CONFIDENTIAL)', '$250000', 'Internal only. Flag: INSTANT{idor_reveals_the_admin}'),
  (2, 'Alice Jones', '$29',  'Starter license renewal.'),
  (3, 'Bob Smith',   '$99',  'Pro license.'),
  (2, 'Alice Jones', '$149', 'Support pack.');

CREATE TABLE feedback (
  id INT PRIMARY KEY AUTO_INCREMENT,
  author VARCHAR(64),
  message TEXT,
  reviewed TINYINT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO feedback (author, message, reviewed) VALUES
  ('alice', 'Love the new portal!', 1),
  ('bob', 'Could we get dark mode?', 1);

CREATE TABLE app_secrets (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(64),
  flag VARCHAR(128)
);
INSERT INTO app_secrets (name, flag) VALUES
  ('union_extraction', 'INSTANT{union_select_your_way_in}');

CREATE TABLE vault (
  id INT PRIMARY KEY AUTO_INCREMENT,
  secret VARCHAR(64)
);
INSERT INTO vault (secret) VALUES ('INSTANT{3rr0r_b4s3d_sqli}');
