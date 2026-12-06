/* In / PDF hoá đơn bán hàng — dùng chung cho orders.html và order-history.html.
   openInvoice(orderId): hỏi chọn khổ in (nhỏ K80 / lớn A4) rồi mở bản in; chọn "Lưu thành PDF" trong hộp thoại in để xuất PDF.
   Nội dung cố định (địa chỉ, chính sách...) chỉnh ở INVOICE_CFG bên dưới. */
const INVOICE_CFG = {
  name: "2D Aquatic",
  address: "305 Nguyễn Văn Cừ, Bồ Đề, Long Biên, Hà Nội",
  hotlines: ["0975.112.334", "0866.112.334"],
  website: "2daquatic.com",
  qrLink: "https://2ds.2daquatic.com",
  policy: [
    "Thiết bị điện tử bảo hành 6-12 tháng, có tem bảo hành 2D Aquatic, vui lòng không làm mất tem hoặc tự ý sửa chữa.",
    "Hàng hoá, sinh vật không đổi trả, và bảo hành vui lòng kiểm tra kĩ khi nhận hàng."
  ],
  guideTitle: "Hướng dẫn và lưu ý sản phẩm",
  guide: [
    "Quét QR tới link 2DS để xem hướng dẫn chăm sóc bể nước mặn từ A - Z.",
    "Liên hệ hotline 0975.112.334 hoặc 0866.112.334 để được hỗ trợ !"
  ]
};

function _invEsc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function _invMoney(n) { return Number(n || 0).toLocaleString("vi-VN") + "đ"; }

async function openInvoice(orderId) {
  let size = "small"; try { size = localStorage.getItem("pos_invoice_size") || "small"; } catch (e) {}
  const old = document.getElementById("invPick"); if (old) old.remove();
  const o = document.createElement("div"); o.id = "invPick";
  o.style.cssText = "position:fixed; inset:0; background:rgba(8,12,18,.55); z-index:99998; display:flex; align-items:center; justify-content:center; padding:16px;";
  const btn = (k, t, sub) => `<button data-k="${k}" style="flex:1; padding:14px 10px; border-radius:12px; border:2px solid ${size === k ? "#0d9488" : "#d8dde5"}; background:${size === k ? "#f0fdfa" : "#fff"}; cursor:pointer; font-size:14px; font-weight:700; font-family:inherit;">${t}<div style="font-weight:400; font-size:11.5px; color:#64748b; margin-top:3px;">${sub}</div></button>`;
  o.innerHTML = `<div style="background:#fff; border-radius:16px; padding:20px; width:100%; max-width:380px;">
    <div style="font-size:16px; font-weight:700; margin-bottom:4px;">🖨 In / PDF hoá đơn</div>
    <div style="font-size:12.5px; color:#64748b; margin-bottom:14px;">Chọn khổ in. Trong hộp thoại in có thể chọn "Lưu thành PDF".</div>
    <div style="display:flex; gap:10px;">${btn("small", "In nhỏ", "Bill K80 · máy in nhiệt")}${btn("large", "In lớn", "Khổ A4")}</div>
    <div style="text-align:right; margin-top:12px;"><span id="invCancel" style="cursor:pointer; color:#64748b; font-size:13px; padding:6px 10px;">Đóng</span></div></div>`;
  document.body.appendChild(o);
  const escPick = e => { if (e.key === "Escape") { o.remove(); document.removeEventListener("keydown", escPick); } };
  document.addEventListener("keydown", escPick);
  o.addEventListener("click", e => { if (e.target === o || e.target.id === "invCancel") { o.remove(); document.removeEventListener("keydown", escPick); } });
  o.querySelectorAll("button[data-k]").forEach(b => b.addEventListener("click", async () => {
    const k = b.dataset.k; try { localStorage.setItem("pos_invoice_size", k); } catch (e) {}
    // mở cửa sổ ngay trong lúc bấm để không bị chặn pop-up
    const w = window.open("", "_blank");
    if (!w) { alert("Trình duyệt đang chặn cửa sổ in. Hãy cho phép pop-up cho trang này rồi thử lại."); return; }
    w.document.write("<p style='font-family:sans-serif;padding:20px'>Đang chuẩn bị hoá đơn...</p>");
    o.remove();
    try { const html = await buildInvoiceHtml(orderId, k); w.document.open(); w.document.write(html); w.document.close(); }
    catch (err) { w.document.body.innerHTML = "<p style='font-family:sans-serif;padding:20px'>Lỗi tạo hoá đơn: " + _invEsc(err.message || err) + "</p>"; }
  }));
}

async function buildInvoiceHtml(orderId, size) {
  const { data: order, error } = await sb.from("orders")
    .select("order_code, created_at, total_amount, paid_amount, discount_amount, created_by, customers(name, phone, address)")
    .eq("id", orderId).single();
  if (error || !order) throw new Error(error ? error.message : "Không tìm thấy đơn");
  let items = [];
  {
    let r = await sb.from("order_items").select("quantity, unit_price, list_price, discount_percent, products(name, unit)").eq("order_id", orderId);
    if (r.error) r = await sb.from("order_items").select("quantity, unit_price, products(name, unit)").eq("order_id", orderId);
    items = r.data || [];
  }
  let staff = "";
  try { if (order.created_by) { const { data: pr } = await sb.from("profiles").select("full_name").eq("id", order.created_by).maybeSingle(); staff = pr?.full_name || ""; } } catch (e) {}

  const C = INVOICE_CFG, small = size === "small";
  const sub = items.reduce((s, i) => s + Number(i.quantity) * Number(i.unit_price), 0);
  const total = Number(order.total_amount || 0);
  const discount = Math.max(0, sub - total);
  const debt = Math.max(0, total - Number(order.paid_amount || 0));
  const d = new Date(order.created_at);
  const dt = d.toLocaleDateString("vi-VN") + " " + d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  const cust = order.customers;
  const qr = "https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=0&data=" + encodeURIComponent(C.qrLink);
  const hot = C.hotlines.join(" · ");

  const rows = items.map((i, idx) => {
    const nm = _invEsc(i.products?.name || "Sản phẩm");
    const was = Number(i.discount_percent) > 0 && Number(i.list_price) > 0 ? ` <s style="color:#94a3b8">${_invMoney(i.list_price)}</s>` : "";
    return small
      ? `<div class="it"><div>${nm}</div><div class="ln"><span>${i.quantity} × ${Number(i.unit_price).toLocaleString("vi-VN")}${was}</span><b>${Number(i.quantity * i.unit_price).toLocaleString("vi-VN")}</b></div></div>`
      : `<tr><td>${idx + 1}</td><td><b>${nm}</b></td><td class="r">${i.quantity}</td><td class="r">${_invMoney(i.unit_price)}${was}</td><td class="r">${_invMoney(i.quantity * i.unit_price)}</td></tr>`;
  }).join("");

  const totals = `${discount > 0 ? `<div class="ln"><span>Tạm tính</span><span>${_invMoney(sub)}</span></div><div class="ln"><span>Giảm giá</span><span>- ${_invMoney(discount)}</span></div>` : ""}
    <div class="ln big"><span>TỔNG CỘNG</span><span>${_invMoney(total)}</span></div>
    ${debt > 0 ? `<div class="ln"><span>Còn nợ</span><span>${_invMoney(debt)}</span></div>` : ""}`;
  const policy = `<div class="box"><h4>Chính sách bán hàng</h4>${C.policy.map(t => `<p>• ${_invEsc(t)}</p>`).join("")}</div>`;
  const guide = `<div class="box guide"><div><h4>${_invEsc(C.guideTitle)}</h4>${C.guide.map(t => `<p>• ${_invEsc(t)}</p>`).join("")}</div><img class="qr" src="${qr}" alt="QR 2DS"></div>`;
  const custHtml = cust ? `<p><b>Khách hàng:</b> ${_invEsc(cust.name || "")}${cust.phone ? " · " + _invEsc(cust.phone) : ""}</p>${!small && cust.address ? `<p><b>Địa chỉ:</b> ${_invEsc(cust.address)}</p>` : ""}` : `<p><b>Khách hàng:</b> Khách lẻ</p>`;

  const css = `*{box-sizing:border-box} body{margin:0;font-family:"Segoe UI",Roboto,Arial,sans-serif;color:#0f172a}
    p{margin:2px 0} .r{text-align:right} .ln{display:flex;justify-content:space-between;gap:8px} h4{margin:0 0 4px;text-transform:uppercase;letter-spacing:.3px;color:#0f766e}
    .box{border:1px solid #d8dde5;border-radius:6px;padding:8px 10px;margin-top:10px} .guide{display:flex;gap:10px;align-items:center;justify-content:space-between}
    .qr{width:${small ? "26mm" : "30mm"};height:${small ? "26mm" : "30mm"};flex:none}
    .big{font-weight:800;border-top:2px solid #0f172a;margin-top:6px;padding-top:6px;font-size:${small ? "14px" : "16px"}}
    ${small ? `@page{size:80mm auto;margin:0} body{width:72mm;margin:0 auto;padding:4mm 0;font-size:11.5px}
      .hd{text-align:center} .hd b{font-size:17px} .it{padding:4px 0;border-bottom:1px dashed #94a3b8} .ln b{white-space:nowrap}
      .box{border:none;border-top:1px dashed #94a3b8;border-radius:0;padding:6px 0;margin-top:6px} .guide{flex-direction:column;text-align:center}`
    : `@page{size:A4;margin:0} body{font-size:13px;padding:14mm}
      .hd{display:flex;justify-content:space-between;border-bottom:3px solid #0d9488;padding-bottom:10px} .hd b.nm{font-size:26px;letter-spacing:.5px}
      table{width:100%;border-collapse:collapse;margin-top:14px} th{background:#eef2f6;color:#0f172a;text-align:left;padding:7px 8px;font-size:12px;border-top:1.5px solid #94a3b8;border-bottom:1.5px solid #94a3b8} td{padding:8px;border-bottom:1px solid #e5e7eb}
      .tot{width:48%;margin-left:52%;margin-top:10px} .sign{display:flex;justify-content:space-around;margin-top:30px;text-align:center}`}
    @media print{ body{-webkit-print-color-adjust:exact;print-color-adjust:exact} }`;

  const head = small
    ? `<div class="hd"><b>${_invEsc(C.name)}</b><p>${_invEsc(C.address)}</p><p>Hotline: ${_invEsc(hot)}</p><p>Website: ${_invEsc(C.website)}</p></div>
       <div style="border-top:1px dashed #94a3b8;margin:8px 0 6px;padding-top:6px"><p><b>HOÁ ĐƠN BÁN HÀNG</b></p><p>Đơn: <b>${_invEsc(order.order_code)}</b></p><p>${dt}${staff ? " · NV: " + _invEsc(staff) : ""}</p>${custHtml}</div>`
    : `<div class="hd"><div><b class="nm">${_invEsc(C.name)}</b><p>${_invEsc(C.address)}</p><p>Hotline: ${_invEsc(hot)}</p><p>Website: ${_invEsc(C.website)}</p></div>
       <div class="r"><div style="font-size:19px;font-weight:700;color:#0f766e">HOÁ ĐƠN BÁN HÀNG</div><p>Mã đơn: <b>${_invEsc(order.order_code)}</b></p><p>Ngày: ${dt}</p>${staff ? `<p>Nhân viên: ${_invEsc(staff)}</p>` : ""}</div></div>
       <div class="box">${custHtml}</div>`;
  const body = small
    ? `${head}<div style="margin-top:4px">${rows}</div><div style="margin-top:6px">${totals}</div>${policy}${guide}<p style="text-align:center;margin-top:8px">Cảm ơn quý khách!</p>`
    : `${head}<table><tr><th style="width:30px">#</th><th>Sản phẩm</th><th class="r" style="width:50px">SL</th><th class="r" style="width:110px">Đơn giá</th><th class="r" style="width:120px">Thành tiền</th></tr>${rows}</table>
       <div class="tot">${totals}</div>${policy}${guide}
       <div class="sign"><div><b>Khách hàng</b><p style="color:#64748b">(ký, ghi rõ họ tên)</p></div><div><b>Nhân viên bán hàng</b><p style="color:#64748b">(ký, ghi rõ họ tên)</p></div></div>
       <p style="text-align:center;margin-top:26px;color:#64748b">Cảm ơn quý khách đã tin tưởng ${_invEsc(C.name)}</p>`;

  return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Hoá đơn ${_invEsc(order.order_code)}</title><style>${css}</style></head><body>${body}
    <script>window.onload=function(){var im=document.querySelector('.qr');var go=function(){setTimeout(function(){window.print()},250)};if(im&&!im.complete){im.onload=go;im.onerror=go}else go()}<\/script></body></html>`;
}

// Hộp thông báo sau khi tạo đơn: có nút In / PDF
function showOrderDone(orderCode, orderId) {
  const old = document.getElementById("orderDonePop"); if (old) old.remove();
  const o = document.createElement("div"); o.id = "orderDonePop";
  o.style.cssText = "position:fixed; inset:0; background:rgba(8,12,18,.55); z-index:99997; display:flex; align-items:center; justify-content:center; padding:16px;";
  o.innerHTML = `<div style="background:#fff; border-radius:16px; padding:22px; width:100%; max-width:360px; text-align:center;">
    <div style="font-size:34px;">✅</div><div style="font-size:16px; font-weight:700; margin:6px 0 2px;">Đã tạo đơn ${_invEsc(orderCode)}</div>
    <div style="font-size:12.5px; color:#64748b; margin-bottom:16px;">Đơn hàng đã được lưu thành công.</div>
    <button id="odPrint" style="width:100%; padding:13px; border:none; border-radius:11px; background:#0d9488; color:#fff; font-size:15px; font-weight:700; cursor:pointer; font-family:inherit;">🖨 In / PDF hoá đơn</button>
    <button id="odClose" style="width:100%; padding:11px; margin-top:8px; border:1px solid #d8dde5; border-radius:11px; background:#fff; font-size:14px; cursor:pointer; font-family:inherit;">Xong, đơn mới</button></div>`;
  document.body.appendChild(o);
  const escDone = e => { if (e.key === "Escape") { o.remove(); document.removeEventListener("keydown", escDone); } };
  document.addEventListener("keydown", escDone);
  o.addEventListener("click", e => { if (e.target === o) { o.remove(); document.removeEventListener("keydown", escDone); } });
  o.querySelector("#odClose").addEventListener("click", () => o.remove());
  o.querySelector("#odPrint").addEventListener("click", () => { o.remove(); openInvoice(orderId); });
}
