import { useState } from "react";
import { createPortal } from "react-dom";
import "./VoucherBox.css";

export function VoucherStatus({
  voucher
}) {
  const {
    seconds,
    code,
    pending,
    error,
    apply
  } = voucher;

  const [dismissed, setDismissed] = useState(false);
  if (!code) return null;
  const time = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  return (
    <>
      <div className="voucher-row">
        <strong>{code}</strong>
        <span className={seconds < 60 ? "voucher-warn" : ""}>
          {pending ? "Đang kiểm tra…" : error || "Còn " + time}
        </span>
        <button
          type="button"
          aria-label="Gỡ mã"
          onClick={() => apply("")}
        >
          ×
        </button>
      </div>
      {error.includes("hết hạn") && !dismissed && createPortal(
        <div className="voucher-alert" role="alert">
          {error}
          <button type="button" onClick={() => setDismissed(true)}>
            Đóng
          </button>
        </div>,
        document.body
      )}
    </>
  );
}

export default function VoucherBox({
  voucher
}) {
  const [draft, setDraft] = useState("");
  if (voucher.code) return <VoucherStatus voucher={voucher} />;
  return (
    <form
      className="voucher-row"
      onSubmit={event => {
        event.preventDefault();
        voucher.apply(draft);
      }}
    >
      <input
        aria-label="Mã giảm giá"
        placeholder="Nhập mã giảm giá"
        maxLength={40}
        value={draft}
        onChange={event => setDraft(event.target.value)}
      />
      <button type="submit" disabled={!draft.trim()}>
        Áp dụng
      </button>
    </form>
  );
}
