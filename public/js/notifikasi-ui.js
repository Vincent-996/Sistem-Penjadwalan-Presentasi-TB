// pasang badge notif di navbar & modal daftar notifikasi pas diklik
export async function setupNotifikasi(btnId = "notifikasi") {
    const btn = document.getElementById(btnId);
    if (!btn) return;

    // ambil jumlah notif unread terbaru buat update angka di badge
    async function refreshBadge() {
        try {
            const res = await fetch("/api/notifikasi");
            if (!res.ok) return null;
            const json = await res.json();
            const count = json.data?.unreadCount ?? 0;
            const numEl = btn.querySelector(".num");
            if (numEl) {
                numEl.textContent = String(count);
                numEl.hidden = count === 0;
            }
            return json.data;
        } catch {
            return null;
        }
    }

    await refreshBadge();

    btn.addEventListener("click", async () => {
        const data = await refreshBadge();
        const items = data?.notifications ?? [];

        // notif yg diliat lgsg dimark as read
        if (items.some((n) => !n.status_dibaca)) {
            await fetch("/api/notifikasi/baca", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}" });
            const numEl = btn.querySelector(".num");
            if (numEl) { numEl.textContent = "0"; numEl.hidden = true; }
        }

        // tutup modal lama kalau masih kebuka sebelum bikin yg baru
        const existing = document.getElementById("notifModalOverlay");
        if (existing) existing.remove();

        const overlay = document.createElement("section");
        overlay.id = "notifModalOverlay";
        overlay.className = "popup-window";
        overlay.style.zIndex = "50";

        const panel = document.createElement("div");
        panel.className = "form-panel";
        panel.style.width = "min(560px, 92vw)";
        panel.style.maxHeight = "80vh";
        panel.style.overflowY = "auto";
        panel.style.display = "block";

        const header = document.createElement("div");
        header.style.display = "flex";
        header.style.justifyContent = "space-between";
        header.style.alignItems = "center";
        header.style.marginBottom = "12px";
        header.innerHTML = `<h2 class="panel-title">Notifikasi</h2>`;

        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "btn-ghost";
        closeBtn.textContent = "Tutup";
        closeBtn.addEventListener("click", () => overlay.remove());
        header.append(closeBtn);

        const list = document.createElement("div");
        list.className = "item-card-list";

        if (items.length === 0) {
            const p = document.createElement("p");
            p.className = "table-empty";
            p.textContent = "Belum ada notifikasi.";
            list.append(p);
        } else {
            for (const n of items) {
                const card = document.createElement("div");
                card.className = "item-card";
                if (!n.status_dibaca) {
                    card.style.borderLeft = "4px solid var(--blue)";
                    card.style.background = "#EFF4FF";
                }
                const waktu = n.waktu_dibuat ? new Date(n.waktu_dibuat).toLocaleString("id-ID") : "";
                card.innerHTML = `
                    <div class="item-card-info" style="width: 100%;">
                        <div style="display:flex; justify-content:space-between; gap:8px; align-items:center;">
                            <strong class="item-card-title">${escapeHtml(n.judul || "Notifikasi")}</strong>
                            <span class="badge-minggu">${!n.status_dibaca ? "Baru" : "Dibaca"}</span>
                        </div>
                        <span class="item-card-sub" style="color: var(--text);">${escapeHtml(n.pesan || "")}</span>
                        <span class="item-card-meta">${escapeHtml(waktu)}</span>
                    </div>
                `;
                list.append(card);
            }
        }

        panel.append(header, list);
        overlay.append(panel);
        overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.remove(); }); // klik area gelap buat nutup modal
        document.body.append(overlay);
    });

    return { refreshBadge };
}

// escape karakter HTML biar teks notif aman dr XSS
function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
}
