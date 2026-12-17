exports.find = async (db, code, lock) => {
  const [rows] = await db.execute(
    "SELECT * FROM vouchers WHERE code = ?" + (lock ? " FOR UPDATE" : ""),
    [code]
  );
  return rows[0];
};

exports.used = async (db, voucherId, userId, lock) => {
  const [rows] = await db.execute(
    "SELECT id FROM orders WHERE voucher_id=? AND user_id=? AND status <> 'CANCELLED' LIMIT 1" + (lock ? " FOR UPDATE" : ""),
    [voucherId, userId]
  );
  return rows.length > 0;
};

exports.release = (db, orderId) => db.execute(
  `UPDATE vouchers v JOIN orders o ON o.voucher_id=v.id
   SET v.used_count=v.used_count-1 WHERE o.id=? AND v.used_count>0`,
     [orderId]
   );
