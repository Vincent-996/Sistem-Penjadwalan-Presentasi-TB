const BULAN_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const HARI_LABEL = { SENIN: "Senin", SELASA: "Selasa", RABU: "Rabu", KAMIS: "Kamis", JUMAT: "Jumat" };
const PALETTE = ["slot-kuliah", "slot-kuliah-alt"];

function formatShortDate(iso) {
    const [, m, d] = iso.split("-").map(Number);
    return `${d} ${BULAN_ID[m - 1]}`;
}

function toMins(hhmm) {
    const [h, m] = hhmm.split(":").map(Number);
    return h * 60 + m;
}

// render tabel jadwal mingguan jam 07:00-19:00 beserta badge periode
export function renderTimelineTable(timelineData, els) {
    const { periode, week, events, konflikSlots } = timelineData;
    const {
        labelRentangMinggu, badgeMingguKe, thDays, timelineBody,
        btnPrevWeek, btnNextWeek
    } = els;

    const first = week.days[0];
    const last = week.days[week.days.length - 1];
    const year = last.tanggal.slice(0, 4);
    labelRentangMinggu.textContent = `${HARI_LABEL[first.hari]} ${formatShortDate(first.tanggal)} - ${HARI_LABEL[last.hari]} ${formatShortDate(last.tanggal)} ${year}`;
    badgeMingguKe.textContent = `Minggu ${week.mingguKe}`;

    if (els.badgePeriodeRange && periode) {
        els.badgePeriodeRange.textContent = `UTS ${formatShortDate(periode.tgl_mulai_uts)} – UAS ${formatShortDate(periode.tgl_selesai_uas)}`;
    }

    btnPrevWeek.disabled = !week.hasPrev;
    btnNextWeek.disabled = !week.hasNext;

    week.days.forEach((d, idx) => {
        if (thDays[idx]) {
            thDays[idx].textContent = `${HARI_LABEL[d.hari]} ${formatShortDate(d.tanggal)}${d.isLibur ? " (Libur)" : ""}`;
        }
    });

    // warna selang seling hijau biru
    const mkColorMap = new Map();
    let colorIdx = 0;
    for (const ev of events) {
        if (ev.kode_mk && !mkColorMap.has(ev.kode_mk)) {
            mkColorMap.set(ev.kode_mk, PALETTE[colorIdx % PALETTE.length]);
            colorIdx++;
        }
    }

    // loop tiap slot 1 jam (07:00 - 19:00) dan isi jadwal per hari
    const rows = [];
    for (let hour = 7; hour < 20; hour++) {
        const slotStart = hour * 60;
        const slotEnd = (hour + 1) * 60;
        const hhmm = String(hour).padStart(2, "0") + ":00";

        const tr = document.createElement("tr");
        const jamTd = document.createElement("td");
        jamTd.className = "cell-jam";
        jamTd.textContent = hhmm;
        tr.append(jamTd);

        for (const day of week.days) {
            const td = document.createElement("td");

            if (day.isLibur) { // hari libur nasional langsung blokir 1 kolom penuh
                const card = document.createElement("div");
                card.className = "slot-card slot-ujian";
                card.innerHTML = `<span class="slot-title">Libur Nasional</span><span class="slot-sub">${escapeHtml(day.keteranganLibur || "")}</span>`;
                td.append(card);
                tr.append(td);
                continue;
            }

            // cari event & bentrok yg irisan waktunya masuk ke slot jam ini
            const dayEvents = events.filter((ev) =>
                ev.tanggal === day.tanggal && toMins(ev.jam_mulai) < slotEnd && toMins(ev.jam_selesai) > slotStart
            );
            const dayKonflik = (konflikSlots || []).filter((k) =>
                k.tanggal === day.tanggal && toMins(k.jam_mulai) < slotEnd && toMins(k.jam_selesai) > slotStart
            );

            if (dayEvents.length === 0 && dayKonflik.length === 0) {
                const card = document.createElement("div");
                card.className = "slot-card slot-kosong";
                card.innerHTML = `<span>Slot kosong</span>`;
                td.append(card);
            } else {
                const wrap = document.createElement("div");
                wrap.style.display = "flex";
                wrap.style.flexDirection = "column";
                wrap.style.gap = "4px";

                for (const ev of dayEvents) {
                    const card = document.createElement("div");
                    let cls = "slot-kuliah";
                    if (ev.tipe === "PRESENTASI") cls = "slot-presentasi";
                    else if (ev.tipe === "UJIAN" || ev.tipe === "KEGIATAN_KHUSUS") cls = "slot-ujian";
                    else if (ev.kode_mk) cls = mkColorMap.get(ev.kode_mk) || "slot-kuliah";

                    card.className = `slot-card ${cls}`;
                    card.innerHTML = `<span class="slot-title">${escapeHtml(ev.judul)}</span><span class="slot-sub">${escapeHtml(ev.jam_mulai)}-${escapeHtml(ev.jam_selesai)} · ${escapeHtml(ev.subjudul)}</span>`;
                    wrap.append(card);
                }

                if (dayKonflik.length > 0) {
                    // gabungin detail bentrok unik buat ditampilin di kartu konflik
                    const details = [...new Set(dayKonflik.flatMap((k) => k.detail))];
                    const card = document.createElement("div");
                    card.className = "slot-card slot-bentrok";
                    card.innerHTML = `<span class="slot-title">Bentrok Jadwal (${details.length})</span><span class="slot-sub">${escapeHtml(details.slice(0, 2).join(", "))}${details.length > 2 ? "..." : ""}</span>`;
                    wrap.append(card);
                }

                td.append(wrap);
            }
            tr.append(td);
        }
        rows.push(tr);
    }

    timelineBody.replaceChildren(...rows);
}

// escape karakter HTML biar aman pas masuk innerHTML
function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
}
