CREATE TABLE vouchers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(40) NOT NULL UNIQUE,
  discount_type ENUM('PERCENT','FIXED') NOT NULL,
  discount_value INT NOT NULL CHECK (discount_value > 0),
  min_order_amount INT UNSIGNED NOT NULL DEFAULT 0,
  max_discount INT UNSIGNED NULL,
  start_date DATETIME NOT NULL,
  end_date DATETIME NOT NULL,
  usage_limit INT UNSIGNED NULL,
  used_count INT UNSIGNED NOT NULL DEFAULT 0,
  status ENUM('ACTIVE','INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CHECK (end_date > start_date),
  CHECK (discount_type <> 'PERCENT' OR discount_value <= 100)
) ENGINE=InnoDB;

ALTER TABLE orders
  ADD subtotal DECIMAL(15,2) NULL,
  ADD voucher_id INT NULL,
  ADD voucher_code VARCHAR(40) NULL,
  ADD discount_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  ADD INDEX idx_voucher_user (voucher_id,user_id,status),
  ADD CONSTRAINT fk_order_voucher FOREIGN KEY (voucher_id) REFERENCES vouchers(id);

-- Ví dụ chạy riêng khi cần
-- INSERT INTO vouchers (code,discount_type,discount_value,min_order_amount,max_discount,start_date,end_date,usage_limit)
-- VALUES ('ANNHIEN10','PERCENT',10,100000,50000,NOW(),DATE_ADD(NOW(), INTERVAL 15 MINUTE),100);
