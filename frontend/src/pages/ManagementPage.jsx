import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./OrderToast.css";
import api from "../services/api";

const money = value => `${Number(value || 0).toLocaleString("vi-VN")} đ`;
const statusLabels = {
  PENDING: "Chờ xác nhận",
  PENDING_PAYMENT: "Chờ thanh toán",
  CONFIRMED: "Đã xác nhận",
  PREPARING: "Đang chuẩn bị",
  SHIPPING: "Đang giao",
  DELIVERED: "Đã giao",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy"
};

const transitions = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  PENDING_PAYMENT: ["CANCELLED"],
  CONFIRMED: ["PREPARING", "CANCELLED"],
  PREPARING: ["SHIPPING", "CANCELLED"],
  SHIPPING: ["DELIVERED"]
};

function OrderToast({
  toast,
  dismiss
}) {
  const failed = toast.kind === "error";
  const cancelled = toast.kind === "cancelled";
  return (
    <div
      className={"order-toast " + toast.kind}
      role={failed ? "alert" : "status"}
    >
      <span aria-hidden="true">
        {failed ? "!" : cancelled ? "−" : "✓"}
      </span>
      <div>
        <strong>
          {failed
            ? "Cập nhật thất bại"
            : cancelled ? "Đã hủy đơn hàng" : "Cập nhật thành công"}
        </strong>
        <div>{toast.message}</div>
      </div>
      <button
        type="button"
        aria-label="Đóng thông báo"
        onClick={dismiss}
      >
        ×
      </button>
      <i aria-hidden="true" onAnimationEnd={dismiss} />
    </div>
  );
}

export default function ManagementPage() {
  const [orderToast, setOrderToast] = useState(null);

  const notifyOrder = (kind, message) => {
    setOrderToast(
      previous => ({
        key: (previous?.key ?? 0) + 1,
        kind,
        message
      })
    );
  };

  const [summary, setSummary] = useState(null);
  const [orders, setOrders] = useState([]);
  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [bookForm, setBookForm] = useState(
    {
      title: "",
      author: "",
      price: "",
      stock: "",
      category_id: "",
      image: "",
      gallery: "",
      description: ""
    }
  );

  const [categoryName, setCategoryName] = useState("");
  const [editingBookId, setEditingBookId] = useState(null);
  const [orderQuery, setOrderQuery] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("ALL");

  const refresh = async () => {
    try {
      const [dashboard, orderList, bookList, categoryList] = await Promise.all([
        api.get("/management/dashboard"),
        api.get("/management/orders"),
        api.get("/management/books"),
        api.get("/management/categories")
      ]);
      setSummary(dashboard.data.data);
      setOrders(orderList.data.data);
      setBooks(bookList.data.data);
      setCategories(categoryList.data.data);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Chưa tải được khu vực quản lý.");
    }
  };

  useEffect(
    () => {
      const timer = window.setTimeout(() => {
        void refresh();
      }, 0);

      return () => window.clearTimeout(timer);
    },
    []
  );

  const updateOrder = async (id, status) => {
    if (status === "CANCELLED" &&
      !window.confirm(`Hủy đơn hàng #${id}? Tồn kho sẽ được hoàn lại.`)) return;
    try {
      await api.patch(`/management/orders/${id}/status`, {
        status
      });

      notifyOrder(
        status === "CANCELLED" ? "cancelled" : "success",
        `Đơn hàng #${id} · ${statusLabels[status] || status}`
      );
      await refresh();
    } catch (requestError) {
      const reason = requestError.response?.data?.message || "Vui lòng thử lại.";
      notifyOrder("error", `Đơn hàng #${id} · ${reason}`);
    }
  };

  const saveBook = async event => {
    event.preventDefault();
    setError("");
    try {
      const payload = {
        ...bookForm,
        price: Number(bookForm.price),
        stock: Number(bookForm.stock),
        category_id: Number(bookForm.category_id)
      };

      let id = editingBookId;
      if (id) await api.put(`/management/books/${id}`, payload); else id = (await api.post("/management/books", payload)).data.data.id;
      const images = bookForm.gallery.split(/\r?\n/).map(url => url.trim()).filter(Boolean);
      await api.put(`/management/books/${id}/images`, {
        images
      });

      setBookForm(
        {
          title: "",
          author: "",
          price: "",
          stock: "",
          category_id: "",
          image: "",
          gallery: "",
          description: ""
        }
      );

      setNotice(editingBookId
        ? "Đã cập nhật sách và bộ sưu tập ảnh."
        : "Đã thêm sách.");
      setEditingBookId(null);
      refresh();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Chưa thêm được sách.");
    }
  };

  const saveCategory = async event => {
    event.preventDefault();
    setError("");
    setNotice("");
    const name = categoryName.trim();
    if (!name) return notifyOrder("error", "Vui lòng nhập tên danh mục.");
    try {
      await api.post("/management/categories", {
        name
      });

      setCategoryName("");
      notifyOrder("success", "Đã thêm danh mục mới.");
      await refresh();
    } catch (requestError) {
      const reason = requestError.response?.data?.message;
      notifyOrder("error", reason || "Chưa thêm được danh mục.");
    }
  };

  const toggleBook = async book => {
    try {
      await api.patch(
        `/management/books/${book.id}/status`,
        {
          status: book.status === "ACTIVE" ? "INACTIVE" : "ACTIVE"
        }
      );

      refresh();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Chưa cập nhật được sách.");
    }
  };

  const toggleCategory = async category => {
    try {
      await api.patch(
        `/management/categories/${category.id}/status`,
        {
          status: category.status === "ACTIVE" ? "INACTIVE" : "ACTIVE"
        }
      );

      refresh();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Chưa cập nhật được danh mục.");
    }
  };

  const editBook = async book => {
    try {
      const images = (await api.get(`/management/books/${book.id}/images`)).data.data.map(
        item => item.image_url
      ).join("\n");
      setEditingBookId(book.id);
      setBookForm(
        {
          title: book.name,
          author: book.author || "",
          price: String(book.sale_price),
          stock: String(book.stock_quantity),
          category_id: String(book.category_id),
          image: book.thumbnail || "",
          gallery: images,
          description: book.short_description || ""
        }
      );

      document.getElementById("management-books")?.scrollIntoView({
        behavior: "smooth"
      });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Chưa tải được ảnh sản phẩm.");
    }
  };

  const editCategory = async category => {
    const name = window.prompt("Tên danh mục:", category.name);
    if (!name?.trim()) return;
    try {
      await api.put(
        `/management/categories/${category.id}`,
        {
          name: name.trim(),
          description: category.description || ""
        }
      );

      refresh();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Chưa cập nhật được danh mục.");
    }
  };

  const visibleOrders = orders.filter(
    item => (orderStatusFilter === "ALL" || item.status === orderStatusFilter) &&
      `${item.id} ${item.full_name}`.toLocaleLowerCase("vi").includes(orderQuery.trim().toLocaleLowerCase("vi"))
  );
  const currentRole = (() => {
    try {
      return JSON.parse(sessionStorage.getItem("user") || "{}").role;
    } catch {
      return "";
    }
  })();

  return (
    <main className="management-page">
      {orderToast && (
        <OrderToast
          key={orderToast.key}
          toast={orderToast}
          dismiss={() => setOrderToast(null)}
        />
      )}
      <header className="management-header">
        <Link to="/">An Nhiên Books</Link>
        <nav>
          <a href="#management-orders">Đơn hàng</a>
          <a href="#management-books">Sản phẩm</a>
          <a href="#management-categories">
            Danh mục
          </a>
          <Link to="/management/reviews">
            Đánh giá
          </Link>
          {currentRole === "ADMIN" && <Link to="/admin/users">Người dùng</Link>}
        </nav>
      </header>
      <section className="management-content">
        <span className="eyebrow">
          KHU VỰC VẬN HÀNH
        </span>
        <h1>Dashboard quản lý</h1>

        {summary && (
          <div className="summary-grid">
            {[
              ["Đơn hàng", summary.total_orders],
              ["Chờ xử lý", summary.pending_orders],
              ["Đã hoàn thành", summary.completed_orders],
              ["Doanh thu hoàn tất", money(summary.revenue)],
              ["Sách đang bán", summary.total_books],
              ["Sắp hết / hết hàng", `${summary.low_stock} / ${summary.out_of_stock}`],
              ["Khách hàng", summary.total_customers]
            ].map(
              ([label, value]) => (
                <article key={label}>
                  <small>{label}</small>
                  <strong>{value ?? 0}</strong>
                </article>
              )
            )}
          </div>
        )}
        {summary && (
          <div className="dashboard-details-grid">
            <section className="management-section">
              <h2>Đơn hàng theo trạng thái</h2>
              <div className="status-count-list">
                {Object.entries(summary.status_counts || {}).length
                  ? Object.entries(summary.status_counts).map(
                    ([status, count]) => (
                      <span key={status}>
                        <b>{statusLabels[status] || status}</b>
                        <strong>{count}</strong>
                      </span>
                    )
                  )
                  : <p>Chưa có đơn hàng.</p>}
              </div>
            </section>
            <section className="management-section">
              <h2>Doanh thu 7 ngày gần nhất</h2>
              {summary.daily_revenue?.length
                ? <div className="management-table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Ngày</th>
                        <th>Đơn hoàn thành</th>
                        <th>Doanh thu</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.daily_revenue.map(
                        item => (
                          <tr key={String(item.day)}>
                            <td>{String(item.day).slice(0, 10)}</td>
                            <td>{item.order_count}</td>
                            <td>{money(item.revenue)}</td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
                : <p>
                  Chưa có đơn hàng hoàn thành trong 7 ngày gần đây.
                </p>}
            </section>
            <section className="management-section">
              <h2>Sách bán chạy</h2>
              {summary.best_sellers?.length
                ? <ol className="best-seller-list">
                  {summary.best_sellers.map(
                    item => (
                      <li key={item.id}>
                        <span>{item.title}</span>
                        <strong>{item.units_sold} cuốn</strong>
                      </li>
                    )
                  )}
                </ol>
                : <p>Chưa có dữ liệu bán hàng.</p>}
            </section>
          </div>
        )}
        <section id="management-orders" className="management-section">
          <h2>Quản lý đơn hàng</h2>
          <div className="management-filter-row">
            <input
              className="management-search"
              placeholder="Tìm mã đơn hoặc khách hàng"
              value={orderQuery}
              onChange={e => setOrderQuery(e.target.value)}
            />
            <select
              aria-label="Lọc đơn theo trạng thái"
              value={orderStatusFilter}
              onChange={e => setOrderStatusFilter(e.target.value)}
            >
              <option value="ALL">
                Tất cả trạng thái
              </option>
              {Object.entries(statusLabels).map(
                ([value, label]) => (
                  <option value={value} key={value}>
                    {label}
                  </option>
                )
              )}
            </select>
          </div>
          <div className="management-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Mã đơn</th>
                  <th>Khách hàng</th>
                  <th>Ngày đặt</th>
                  <th>Tổng</th>
                  <th>Thanh toán</th>
                  <th>Trạng thái</th>
                  <th>Cập nhật</th>
                </tr>
              </thead>
              <tbody>
                {visibleOrders.map(
                  order => (
                    <tr key={order.id}>
                      <td>
                        <Link to={`/management/orders/${order.id}`}>
                          #
                          {order.id}
                        </Link>
                      </td>
                      <td>{order.full_name}</td>
                      <td>
                        {new Date(order.created_at).toLocaleDateString("vi-VN")}
                      </td>
                      <td>{money(order.total_amount)}</td>
                      <td>
                        {order.payment_method} · {order.payment_status}
                      </td>
                      <td>
                        {statusLabels[order.status] || order.status}
                      </td>
                      <td>
                        <select
                          aria-label={`Cập nhật đơn ${order.id}`}
                          value=""
                          disabled={!transitions[order.status]?.length}
                          onChange={e => updateOrder(order.id, e.target.value)}
                        >
                          <option value="">Chọn…</option>
                          {(transitions[order.status] || []).map(
                            status => (
                              <option key={status} value={status}>
                                {statusLabels[status]}
                              </option>
                            )
                          )}
                        </select>
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
            {visibleOrders.length === 0 && <p>Không tìm thấy đơn hàng phù hợp.</p>}
          </div>
        </section>
        <section id="management-books" className="management-section">
          <h2>
            {editingBookId ? "Chỉnh sửa sách" : "Thêm sách"}
          </h2>
          <form className="management-form" onSubmit={saveBook}>
            <input
              required
              maxLength="255"
              placeholder="Tên sách"
              value={bookForm.title}
              onChange={e => setBookForm({
                ...bookForm,
                title: e.target.value
              })}
            />
            <input
              maxLength="150"
              placeholder="Tác giả"
              value={bookForm.author}
              onChange={e => setBookForm({
                ...bookForm,
                author: e.target.value
              })}
            />
            <input
              required
              type="number"
              min="0"
              step="1"
              placeholder="Giá bán"
              value={bookForm.price}
              onChange={e => setBookForm({
                ...bookForm,
                price: e.target.value
              })}
            />
            <input
              required
              type="number"
              min="0"
              step="1"
              placeholder="Tồn kho"
              value={bookForm.stock}
              onChange={e => setBookForm({
                ...bookForm,
                stock: e.target.value
              })}
            />
            <select
              required
              value={bookForm.category_id}
              onChange={e => setBookForm(
                {
                  ...bookForm,
                  category_id: e.target.value
                }
              )}
            >
              <option value="">Chọn danh mục</option>
              {categories.filter(item => item.status === "ACTIVE").map(
                item => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                )
              )}
            </select>
            <input
              maxLength="255"
              placeholder="URL ảnh bìa"
              value={bookForm.image}
              onChange={e => setBookForm({
                ...bookForm,
                image: e.target.value
              })}
            />
            <textarea
              maxLength="10000"
              placeholder="Mô tả chi tiết"
              value={bookForm.description}
              onChange={e => setBookForm(
                {
                  ...bookForm,
                  description: e.target.value
                }
              )}
            />
            <textarea
              maxLength="2600"
              placeholder="Ảnh chi tiết: mỗi URL https:// trên một dòng (tối đa 10 ảnh)"
              value={bookForm.gallery}
              onChange={e => setBookForm({
                ...bookForm,
                gallery: e.target.value
              })}
            />
            <button>
              {editingBookId ? "Lưu thay đổi" : "Thêm sách"}
            </button>
            {editingBookId && (
              <button
                type="button"
                className="outline-button"
                onClick={() => {
                  setEditingBookId(null);
                  setBookForm(
                    {
                      title: "",
                      author: "",
                      price: "",
                      stock: "",
                      category_id: "",
                      image: "",
                      gallery: "",
                      description: ""
                    }
                  );
                }}
              >
                Hủy sửa
              </button>
            )}
          </form>
          <div className="management-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Sách</th>
                  <th>Danh mục</th>
                  <th>Giá</th>
                  <th>Tồn kho</th>
                  <th>Trạng thái</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {books.map(
                  book => (
                    <tr key={book.id}>
                      <td>{book.name} · {book.author}</td>
                      <td>{book.category_name}</td>
                      <td>{money(book.sale_price)}</td>
                      <td>{book.stock_quantity}</td>
                      <td>{book.status}</td>
                      <td>
                        <button className="outline-button" onClick={() => editBook(book)}>
                          Sửa
                        </button> <button className="outline-button" onClick={() => toggleBook(book)}>
                          {book.status === "ACTIVE" ? "Ngừng bán" : "Khôi phục"}
                        </button>
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        </section>
        <section id="management-categories" className="management-section">
          <h2>Danh mục</h2>
          <form className="category-form" onSubmit={saveCategory}>
            <input
              aria-required="true"
              maxLength="100"
              placeholder="Tên danh mục mới"
              value={categoryName}
              onChange={e => setCategoryName(e.target.value)}
            />
            <button>Thêm danh mục</button>
          </form>
          <div className="management-chip-list">
            {categories.map(
              item => (
                <span key={item.id}>
                  <button className="outline-button" onClick={() => editCategory(item)}>
                    Sửa {item.name}
                  </button> <button className="outline-button" onClick={() => toggleCategory(item)}>
                    {item.status === "ACTIVE" ? "Ẩn" : "Hiện lại"}
                  </button>
                </span>
              )
            )}
          </div>
        </section>
      </section>
    </main>
  );
}

export function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    password: ""
  });

  const refresh = async () => {
    try {
      setUsers((await api.get("/admin/users")).data.data);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Chưa tải được người dùng.");
    }
  };

  useEffect(
    () => {
      const timer = window.setTimeout(() => {
        void refresh();
      }, 0);

      return () => window.clearTimeout(timer);
    },
    []
  );

  const createManager = async event => {
    event.preventDefault();
    try {
      await api.post("/admin/users/managers", form);
      setForm(
        {
          full_name: "",
          email: "",
          phone: "",
          password: ""
        }
      );

      refresh();
    } catch (requestError) {
      setError(requestError.response?.data?.message ||
        "Chưa tạo được tài khoản quản lý.");
    }
  };

  const update = async (id, field, value) => {
    try {
      await api.patch(
        `/admin/users/${id}/${field}`,
        {
          [field === "role" ? "role" : "status"]: value
        }
      );

      refresh();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Chưa cập nhật được tài khoản.");
    }
  };

  const visibleUsers = users.filter(
    user => (roleFilter === "ALL" || user.role === roleFilter) &&
      (statusFilter === "ALL" || user.status === statusFilter) &&
      `${user.full_name} ${user.email} ${user.phone || ""}`.toLocaleLowerCase("vi").includes(query.trim().toLocaleLowerCase("vi"))
  );
  return (
    <main className="management-page">
      <header className="management-header">
        <Link to="/management">← Dashboard</Link>
        <span>Quản trị tài khoản</span>
      </header>
      <section className="management-content">
        <h1>Tài khoản người dùng</h1>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <form className="management-form" onSubmit={createManager}>
          <h2>Tạo tài khoản Manager</h2>
          <input
            required
            placeholder="Họ tên"
            value={form.full_name}
            onChange={e => setForm({
              ...form,
              full_name: e.target.value
            })}
          />
          <input
            required
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={e => setForm({
              ...form,
              email: e.target.value
            })}
          />
          <input
            required
            placeholder="Số điện thoại"
            value={form.phone}
            onChange={e => setForm({
              ...form,
              phone: e.target.value
            })}
          />
          <input
            required
            minLength="8"
            type="password"
            placeholder="Mật khẩu tạm (8+ ký tự)"
            value={form.password}
            onChange={e => setForm({
              ...form,
              password: e.target.value
            })}
          />
          <button>Tạo Manager</button>
        </form>
        <div className="management-filter-row">
          <input
            className="management-search"
            placeholder="Tìm theo tên, email, số điện thoại"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
          <select
            aria-label="Lọc theo vai trò"
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value)}
          >
            <option value="ALL">Tất cả vai trò</option>
            <option value="CUSTOMER">Customer</option>
            <option value="MANAGER">Manager</option>
            <option value="ADMIN">Admin</option>
          </select>
          <select
            aria-label="Lọc theo trạng thái"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="ALL">
              Tất cả trạng thái
            </option>
            <option value="ACTIVE">
              Đang hoạt động
            </option>
            <option value="LOCKED">Đã khóa</option>
          </select>
        </div>
        <div className="management-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Người dùng</th>
                <th>Email</th>
                <th>Vai trò</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {visibleUsers.map(
                user => (
                  <tr key={user.id}>
                    <td>{user.full_name}</td>
                    <td>{user.email}</td>
                    <td>
                      <select
                        value={user.role}
                        onChange={e => update(user.id, "role", e.target.value)}
                      >
                        <option>CUSTOMER</option>
                        <option>MANAGER</option>
                        <option>ADMIN</option>
                      </select>
                    </td>
                    <td>{user.status}</td>
                    <td>
                      <button
                        className="outline-button"
                        onClick={() => update(user.id, "status", user.status === "ACTIVE" ? "LOCKED" : "ACTIVE")}
                      >
                        {user.status === "ACTIVE" ? "Khóa" : "Mở khóa"}
                      </button>
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
          {visibleUsers.length === 0 && <p>Không tìm thấy tài khoản phù hợp.</p>}
        </div>
      </section>
    </main>
  );
}
