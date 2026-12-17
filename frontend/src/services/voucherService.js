import { useEffect, useState } from "react";
import api from "./api";

const KEY = "an-nhien-voucher";

export const clearVoucher = () => sessionStorage.removeItem(KEY);

export function useVoucher(cart, subtotal) {
  const [code, setCode] = useState(() => sessionStorage.getItem(KEY) || "");
  const [result, setResult] = useState(null);
  const [now, setNow] = useState(Date.now);
  const items = JSON.stringify(cart.map(({
    id,
    quantity
  }) => ({
    id,
    quantity
  })));

  const key = JSON.stringify([code, items, subtotal]);
  const current = result?.key === key ? result : null;
  const seconds = current?.until
    ? Math.max(0, Math.ceil((current.until - now) / 1000))
    : 0;
  useEffect(
    () => {
      if (!code || items === "[]") {
        clearVoucher();
        return;
      }

      sessionStorage.setItem(KEY, code);
      const controller = new AbortController();
      const start = Date.now();
      api.post(
        "/vouchers/validate",
        {
          code,
          items: JSON.parse(items)
        },
        {
          signal: controller.signal
        }
      ).then(({
        data: {
          data
        }
      }) => {
        if (controller.signal.aborted) return;
        if (data.subtotal !== subtotal) throw new Error("Giá sách đã thay đổi. Hãy cập nhật giỏ hàng.");
        setNow(Date.now());
        setResult(
          {
            key,
            discount: data.discount,
            until: start + data.remainingSeconds * 1000
          }
        );
      }).catch(err => {
        if (!controller.signal.aborted) setResult(
          {
            key,
            error: err.response?.data?.message ||
            (err.isAxiosError ? "Chưa thể kiểm tra mã." : err.message)
          }
        );
      });

      return () => controller.abort();
    },
    [code, items, subtotal, key]
  );

  useEffect(
    () => {
      if (!current?.until) return;
      const timer = setInterval(
        () => {
          setNow(Date.now());
          if (Date.now() >= current.until) clearInterval(timer);
        },
        1000
      );

      return () => clearInterval(timer);
    },
    [current]
  );

  const apply = value => {
    setResult(null);
    setCode(value.trim().toUpperCase());
    if (!value.trim()) clearVoucher();
  };

  return {
    code,
    apply,
    seconds,
    pending: !!code && !current,
    discount: seconds ? current.discount : 0,
    error: current?.error ||
    (current?.until && !seconds ? "Mã giảm giá đã hết hạn." : "")
  };
}
