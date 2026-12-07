/* Phiếu sao kê khách hàng (A4, kiểu B: Phí chăm sóc / Hàng hoá-sinh vật / Tổng kết).
   openCareStatement({ customerId, tankId }) — mở cửa sổ in; chọn "Lưu thành PDF" để xuất PDF. */
function _stEsc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function _stMoney(n) { return Number(n || 0).toLocaleString("vi-VN") + "đ"; }
function _stDate(d) { if (!d) return ""; const x = new Date(d); return String(x.getDate()).padStart(2, "0") + "/" + String(x.getMonth() + 1).padStart(2, "0") + "/" + x.getFullYear(); }

async function openCareStatement(opt) {
  const w = window.open("", "_blank");
  if (!w) { alert("Trình duyệt chặn cửa sổ in. Cho phép popup rồi bấm lại."); return; }
  w.document.write("<p style='font-family:sans-serif;padding:20px'>Đang tạo phiếu sao kê...</p>");
  try {
    const C = (typeof INVOICE_CFG !== "undefined") ? INVOICE_CFG : { name: "2D Aquatic", address: "", hotlines: [], website: "" };
    const cid = opt.customerId || null;
    let cust = null, tanks = [];
    if (cid) {
      const c = await sb.from("customers").select("id, name, phone, address").eq("id", cid).single(); cust = c.data || null;
      const t = await sb.from("tanks").select("id, name, care_fee, care_paid_until").eq("customer_id", cid); tanks = t.data || [];
    }
    if (opt.tankId && !tanks.some(t => t.id === opt.tankId)) {
      const t = await sb.from("tanks").select("id, name, care_fee, care_paid_until").eq("id", opt.tankId).single(); if (t.data) tanks.push(t.data);
    }
    const tankIds = tanks.map(t => t.id), tankName = id => (tanks.find(t => t.id === id) || {}).name || "";
    let pays = [];
    if (tankIds.length) { const p = await sb.from("tank_care_payments").select("*").in("tank_id", tankIds).order("paid_on"); pays = p.data || []; }
    let orders = [], manual = [];
    if (cid) {
      const o = await sb.from("orders").select("id, order_code, created_at, total_amount, paid_amount, status").eq("customer_id", cid).eq("status", "completed").order("created_at");
      orders = o.data || [];
      if (orders.length) {
        const ids = orders.map(x => x.id); const items = [];
        for (let i = 0; i < ids.length; i += 100) {
          const r = await sb.from("order_items").select("order_id, quantity, unit_price, products(name, unit)").in("order_id", ids.slice(i, i + 100)); items.push(...(r.data || []));
        }
        orders.forEach(od => od.items = items.filter(x => x.order_id === od.id));
      }
      const m = await sb.from("customer_debts").select("amount, paid_amount, note, debt_date").eq("customer_id", cid); manual = m.error ? [] : (m.data || []);
    }
    const careTotal = pays.reduce((s, p) => s + Number(p.amount || 0), 0);
    const goodsTotal = orders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
    const goodsPaid = orders.reduce((s, o) => s + Number(o.paid_amount || 0), 0);
    const manualDebt = manual.reduce((s, m) => s + Math.max(Number(m.amount || 0) - Number(m.paid_amount || 0), 0), 0);
    const debt = Math.max(goodsTotal - goodsPaid, 0) + manualDebt;
    const careRows = pays.map(p => `<tr><td>${_stDate(p.paid_on)}</td><td>${tanks.length > 1 ? _stEsc(tankName(p.tank_id)) + " · " : ""}Chăm sóc ${p.months ? p.months + " tháng" : ""}${p.paid_until ? " (đến " + _stDate(p.paid_until) + ")" : ""}${p.note ? " · " + _stEsc(p.note) : ""}</td><td class="r">${_stMoney(p.amount)}</td></tr>`).join("");
    const goodsRows = orders.map(o => {
      const lines = (o.items || []).map(it => `<tr><td>${_stDate(o.created_at)}</td><td>${_stEsc(it.products?.name || "")}</td><td class="r">${it.quantity}${it.products?.unit ? " " + _stEsc(it.products.unit) : ""}</td><td class="r">${_stMoney(it.unit_price)}</td><td class="r">${_stMoney(Number(it.quantity) * Number(it.unit_price))}</td></tr>`).join("");
      const left = Number(o.total_amount) - Number(o.paid_amount);
      return lines + `<tr class="sub"><td colspan="4">Đơn ${_stEsc(o.order_code)} · đã trả ${_stMoney(o.paid_amount)}${left > 0 ? " · <b>còn nợ " + _stMoney(left) + "</b>" : ""}</td><td class="r"><b>${_stMoney(o.total_amount)}</b></td></tr>`;
    }).join("");
    const manualRows = manual.filter(m => Number(m.amount) - Number(m.paid_amount || 0) > 0).map(m => `<tr><td>${_stDate(m.debt_date)}</td><td colspan="3">Nợ ghi tay${m.note ? " · " + _stEsc(m.note) : ""}</td><td class="r">${_stMoney(Number(m.amount) - Number(m.paid_amount || 0))}</td></tr>`).join("");
    const css = `@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font-family:Arial,Helvetica,sans-serif;color:#1d2733;font-size:12.5px}
.pg{padding:14mm 14mm}h1{font-size:20px;margin:0}.top{display:flex;justify-content:space-between;border-bottom:2px solid #1d2733;padding-bottom:8px}
.sec{background:#eef1f4;padding:5px 8px;font-weight:700;margin-top:14px;display:flex;justify-content:space-between;-webkit-print-color-adjust:exact;print-color-adjust:exact}
table{width:100%;border-collapse:collapse;margin-top:2px}td,th{padding:4px 8px;border-bottom:1px solid #e4e8ed;vertical-align:top;text-align:left}th{font-size:11px;color:#64748b}.r{text-align:right}
tr.sub td{background:#fafbfc;-webkit-print-color-adjust:exact;print-color-adjust:exact}.tot{margin-top:14px;border-top:2px solid #1d2733;padding-top:8px}.tot div{display:flex;justify-content:space-between;padding:2px 8px}
.red{color:#c93c3c}.foot{margin-top:18px;font-size:11px;color:#64748b}tr{page-break-inside:avoid}`;
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Sao kê ${_stEsc(cust?.name || "")}</title><style>${css}</style></head><body><div class="pg">
<div class="top"><div><h1>${_stEsc(C.name)}</h1><div>${_stEsc(C.address || "")}</div><div>Hotline: ${(C.hotlines || []).join(" - ")}${C.website ? " · " + _stEsc(C.website) : ""}</div></div><div style="text-align:right"><b style="font-size:15px">PHIẾU SAO KÊ</b><div>Ngày ${_stDate(new Date())}</div></div></div>
<div style="margin-top:10px"><b>Khách hàng: ${_stEsc(cust?.name || "—")}</b>${cust?.phone ? " · " + _stEsc(cust.phone) : ""}${cust?.address ? "<div>" + _stEsc(cust.address) + "</div>" : ""}${tanks.length ? "<div>Bể chăm sóc: " + tanks.map(t => _stEsc(t.name)).join(", ") + "</div>" : ""}</div>
<div class="sec"><span>A. Phí chăm sóc bể</span><span>${_stMoney(careTotal)}</span></div>
<table><tr><th style="width:80px">Ngày</th><th>Hạng mục</th><th class="r" style="width:110px">Số tiền</th></tr>${careRows || `<tr><td colspan="3" style="color:#94a3b8">Chưa có lần thu phí chăm sóc nào.</td></tr>`}</table>
<div class="sec"><span>B. Hàng hoá, sinh vật đã cung cấp</span><span>${_stMoney(goodsTotal)}</span></div>
<table><tr><th style="width:80px">Ngày</th><th>Sản phẩm</th><th class="r" style="width:70px">SL</th><th class="r" style="width:95px">Đơn giá</th><th class="r" style="width:105px">Thành tiền</th></tr>${goodsRows || `<tr><td colspan="5" style="color:#94a3b8">Chưa có đơn hàng.</td></tr>`}${manualRows}</table>
<div class="sec"><span>C. Tổng kết</span><span></span></div>
<div class="tot"><div><span>Phí chăm sóc đã thu</span><span>${_stMoney(careTotal)}</span></div><div><span>Hàng hoá đã cung cấp</span><span>${_stMoney(goodsTotal)}</span></div><div><span>Đã thanh toán (hàng hoá)</span><span>${_stMoney(goodsPaid)}</span></div>${manualDebt ? `<div><span>Nợ ghi tay</span><span>${_stMoney(manualDebt)}</span></div>` : ""}<div style="font-size:15px;font-weight:700;margin-top:4px"><span>CÒN NỢ</span><span class="${debt > 0 ? "red" : ""}">${_stMoney(debt)}</span></div></div>
<div class="foot">Cảm ơn quý khách đã tin tưởng 2D Aquatic.</div></div><script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>`;
    w.document.open(); w.document.write(html); w.document.close();
  } catch (e) { w.close(); alert("Không tạo được phiếu: " + (e.message || e)); }
}
