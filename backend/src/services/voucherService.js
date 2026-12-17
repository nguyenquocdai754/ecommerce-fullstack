const pool = require("../config/database");
const model = require("../models/voucherModel");

function reject(message) {
  throw Object.assign(new Error(message), {
    status: 409
  });
}

async function quote(db, userId, code, subtotal, lock = false) {
  if (typeof code !== "string" || !code.trim() || code.length > 40) reject("Mã giảm giá không hợp lệ.");
  const v = await model.find(db, code.trim().toUpperCase(), lock);
  if (!v || v.status !== "ACTIVE") reject("Mã không tồn tại hoặc đã hết hạn.");
  const [[time]] = await db.execute(
    "SELECT start_date <= NOW() AS started, TIMESTAMPDIFF(SECOND,NOW(),end_date) AS seconds FROM vouchers WHERE id=?",
    [v.id]
  );
  if (!time.started) reject("Mã chưa đến ngày sử dụng.");
  if (time.seconds <= 0) reject("Mã giảm giá đã hết hạn.");
  if (v.usage_limit != null && v.used_count >= v.usage_limit) reject("Mã đã hết lượt.");
  if (subtotal < v.min_order_amount) reject("Đơn tối thiểu " + v.min_order_amount.toLocaleString("vi-VN") + " đ.");
  if (await model.used(db, v.id, userId, lock)) reject("Bạn đã dùng mã này.");
  const raw = v.discount_type === "PERCENT"
    ? subtotal * v.discount_value / 100
    : v.discount_value;
  const discount = Math.floor(Math.min(raw, v.max_discount ?? subtotal, subtotal));
  if (!(discount > 0)) reject("Mã không áp dụng được.");
  return {
    id: v.id,
    code: v.code,
    subtotal,
    discount,
    total: subtotal - discount,
    remainingSeconds: time.seconds
  };
}

exports.validate = async (userId, {
  code,
  items
} = {}) => {
  if (!Array.isArray(items) || !items.length || items.length > 50) reject("Giỏ hàng không hợp lệ.");
  const ids = new Set();
  let subtotal = 0;
  for (const item of items) {
    const id = Number(item?.id),
      qty = Number(item?.quantity);
    if (!Number.isSafeInteger(id) ||
      ids.has(id) ||
      !Number.isSafeInteger(qty) ||
      qty < 1) reject("Số lượng không hợp lệ.");
    ids.add(id);
    const [[book]] = await pool.execute(
      `SELECT b.price,b.stock FROM books b JOIN categories c ON b.category_id=c.id
       WHERE b.id=? AND b.status='ACTIVE' AND c.status='ACTIVE'`,
         [id]
       );
    if (!book || book.stock < qty) reject("Vui lòng kiểm tra lại tồn kho.");
    subtotal += Number(book.price) * qty;
  }

  return quote(pool, userId, code, subtotal);
};

exports.reserve = async (db, userId, input, subtotal, shippingFee) => {
  if (input.voucherCode == null) return {
    id: null,
    code: null,
    discount: 0
  };

  const result = await quote(db, userId, input.voucherCode, subtotal, true);
  if (input.expectedTotal !== result.total + shippingFee ||
    input.expectedDiscount !== result.discount) reject("Giá đã thay đổi. Hãy áp dụng lại mã trong giỏ hàng.");
  const [change] = await db.execute(
    "UPDATE vouchers SET used_count=used_count+1 WHERE id=? AND NOW()<end_date",
    [result.id]
  );
  if (!change.affectedRows) reject("Mã giảm giá đã hết hạn.");
  return result;
};

exports.release = model.release;
