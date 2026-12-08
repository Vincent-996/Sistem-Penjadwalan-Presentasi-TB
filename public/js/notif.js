const notifButton = document.getElementById("notifikasi");

function buatContainerNotif() {
    const notifContainer = document.createElement("div");
    notifContainer.className = "notif";
    notifContainer.hidden = true;
    
    const notifHeader = document.createElement("div");
    notifHeader.className = "notif_header";
    
    const notifTitle = document.createElement("h3");
    notifTitle.className = "notif_title";
    notifTitle.textContent = "Notifikasi";
    
    notifHeader.appendChild(notifTitle);
    notifContainer.appendChild(notifHeader);
    document.body.appendChild(notifContainer);
    return notifContainer;
}

function buatNotifCard({ judul, pesan, waktu, sudahDibaca = false }) {
    const card = document.createElement("div");
    card.className = "notif_card";
    if (!sudahDibaca) {
        card.classList.add("unread");
    }

    const cardTop = document.createElement("div");
    cardTop.className = "notif_card_top";

    const titleEl = document.createElement("div");
    titleEl.className = "notif_card_title";
    titleEl.textContent = judul;

    cardTop.appendChild(titleEl);

    if (!sudahDibaca) {
        const dotEl = document.createElement("span");
        dotEl.className = "notif_unread_dot";
        dotEl.setAttribute("aria-hidden", "true");
        cardTop.appendChild(dotEl);
    }

    const messageEl = document.createElement("div");
    messageEl.className = "notif_card_pesan";
    messageEl.textContent = pesan;

    const timeEl = document.createElement("div");
    timeEl.className = "notif_card_waktu";
    timeEl.textContent = waktu;

    card.append(cardTop, messageEl, timeEl);
    return card;
}

// Create the notification container and append it to the body
const notifContainer = buatContainerNotif();

// Add event listener to the notification button to toggle visibility of the notification container
notifButton?.addEventListener("click", () => {
    notifContainer.hidden = !notifContainer.hidden;
});

//Generate dummy notifications for testing
const notifList = document.createElement("div");
notifList.className = "notif_list";

const dummyNotif = [
    {
        judul: "Jadwal Presentasi",
        pesan: "Presentasi Kelompok 1 dijadwalkan Selasa, 13 Okt pukul 10:00 di R.9122.",
        waktu: "5 menit lalu",
        sudahDibaca: false,
    },
    {
        judul: "Konfirmasi Jadwal Kuliah",
        pesan: "Jadwal kuliah semester ini sudah tersimpan.",
        waktu: "Kemarin",
        sudahDibaca: true,
    },
    {
        judul: "Jadwal Presentasi",
        pesan: "Presentasi Kelompok 1 dijadwalkan Selasa, 13 Okt pukul 10:00 di R.9122.",
        waktu: "5 menit lalu",
        sudahDibaca: false,
    },{
        judul: "Jadwal Presentasi",
        pesan: "Presentasi Kelompok 1 dijadwalkan Selasa, 13 Okt pukul 10:00 di R.9122.",
        waktu: "5 menit lalu",
        sudahDibaca: false,
    },{
        judul: "Jadwal Presentasi",
        pesan: "Presentasi Kelompok 1 dijadwalkan Selasa, 13 Okt pukul 10:00 di R.9122.",
        waktu: "5 menit lalu",
        sudahDibaca: false,
    },{
        judul: "Jadwal Presentasi",
        pesan: "Presentasi Kelompok 1 dijadwalkan Selasa, 13 Okt pukul 10:00 di R.9122.",
        waktu: "5 menit lalu",
        sudahDibaca: false,
    },{
        judul: "Jadwal Presentasi",
        pesan: "Presentasi Kelompok 1 dijadwalkan Selasa, 13 Okt pukul 10:00 di R.9122.",
        waktu: "5 menit lalu",
        sudahDibaca: false,
    },{
        judul: "Jadwal Presentasi",
        pesan: "Presentasi Kelompok 1 dijadwalkan Selasa, 13 Okt pukul 10:00 di R.9122.",
        waktu: "5 menit lalu",
        sudahDibaca: false,
    },
];

dummyNotif.forEach((item) => {
    notifList.appendChild(buatNotifCard(item));
});
notifContainer.appendChild(notifList);

// Add event listener to mark notifications as read when clicked
notifList.addEventListener("click", (event) => {
    const card = event.target.closest(".notif_card");
    if (card && card.classList.contains("unread")) {
        card.classList.remove("unread");
        card.querySelector(".notif_unread_dot")?.remove();
    }
});