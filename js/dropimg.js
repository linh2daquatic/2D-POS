/* Kéo thả / dán ảnh vào mọi ô chọn ảnh (input type=file nhận ảnh).
   - Kéo ảnh vào khung chứa ô chọn ảnh → tự gán ảnh (khung viền xanh khi kéo qua)
   - Đang mở cửa sổ có ô chọn ảnh: Ctrl+V dán ảnh (chụp màn hình / copy ảnh) cũng được
   - Ảnh HEIC vẫn được đổi sang JPEG ở bước xử lý sẵn có. */
(function () {
  window.__DROPIMG__ = true;
  const isImg = f => f && (/^image\//.test(f.type) || /\.(heic|heif|jpe?g|png|webp|gif)$/i.test(f.name || ""));
  const zoneOf = inp => inp.closest(".field, tr") || (inp.closest("label") && inp.closest("label").parentElement) || inp.parentElement;
  const visibleInputs = () => [...document.querySelectorAll('input[type="file"]')].filter(i => /image|heic|heif/i.test(i.accept || "") && !i.disabled && (i.closest(".modal-overlay.open") || !i.closest(".modal-overlay")) && zoneOf(i) && zoneOf(i).offsetParent !== null);
  function give(inp, file) {
    try { const dt = new DataTransfer(); dt.items.add(file); inp.files = dt.files; inp.dispatchEvent(new Event("change", { bubbles: true })); return true; } catch (e) { return false; }
  }
  function findInput(target) {
    const list = visibleInputs();
    for (let el = target; el && el !== document; el = el.parentElement) {
      const hit = list.find(i => zoneOf(i) === el);
      if (hit) return { inp: hit, zone: el };
    }
    return null;
  }
  let lastZone = null;
  const clear = () => { if (lastZone) { lastZone.style.outline = ""; lastZone.style.outlineOffset = ""; lastZone = null; } };
  const hasFiles = e => e.dataTransfer && [...(e.dataTransfer.types || [])].includes("Files");
  document.addEventListener("dragover", e => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    const h = findInput(e.target);
    if (!h) { clear(); e.dataTransfer.dropEffect = "none"; return; }
    e.dataTransfer.dropEffect = "copy";
    if (lastZone !== h.zone) { clear(); lastZone = h.zone; h.zone.style.outline = "2px dashed #0d9488"; h.zone.style.outlineOffset = "2px"; }
  });
  document.addEventListener("dragleave", e => { if (!e.relatedTarget) clear(); });
  document.addEventListener("drop", e => {
    if (!hasFiles(e)) return;
    e.preventDefault(); clear();   // chặn trình duyệt tự mở ảnh thay trang
    const h = findInput(e.target); if (!h) return;
    const f = [...e.dataTransfer.files].find(isImg);
    if (!f) { alert("Chỉ nhận file ảnh (JPG, PNG, HEIC...)."); return; }
    give(h.inp, f);
  });
  document.addEventListener("paste", e => {
    const t = e.target; if (t && /^(INPUT|TEXTAREA)$/.test(t.tagName) && t.type !== "file") return;   // đang gõ chữ thì thôi
    const f = [...(e.clipboardData?.files || [])].find(isImg); if (!f) return;
    const list = visibleInputs(); const modal = list.filter(i => i.closest(".modal-overlay.open"));
    const inp = (modal.length ? modal : list.length === 1 ? list : [])[0]; if (!inp) return;
    e.preventDefault(); give(inp, f.name ? f : new File([f], "anh-dan.png", { type: f.type }));
  });
  /* Gợi ý "hoặc kéo thả ảnh vào đây" cạnh nút chọn ảnh */
  const hint = () => document.querySelectorAll('label input[type="file"][accept*="image"]').forEach(i => {
    const lb = i.closest("label"); if (!lb || lb.dataset.dd) return; lb.dataset.dd = 1;
    lb.title = (lb.title ? lb.title + " · " : "") + "Có thể kéo thả hoặc Ctrl+V dán ảnh";
  });
  new MutationObserver(hint).observe(document.documentElement, { childList: true, subtree: true }); hint();
})();
