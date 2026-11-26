const main = document.querySelector("main");
const listError = document.getElementById("listError");

function showAlert(element, message) {
    element.hidden = false;
    element.querySelector(".alert-body").textContent = message;
}

const pickerOpts = {
  types: [
    {
      description: "Spreadsheet",
      accept: {
        "text/csv": [".csv"]
      },
    },
  ],
  excludeAcceptAllOption: true,
  multiple: false,
};

const csvHeaders = 
{
    "nama,nip,email": "dosen",
    "nama,npm,email": "mahasiswa",
    "nama,kapasitas": "ruangan",
    "kode mk,nama mk,jumlah kelas": "matakuliah"
};

const tableHeaders =
{
    "dosen": ["Nama", "NIP", "Email"],
    "mahasiswa": ["Nama", "NPM", "Email"],
    "ruangan": ["Nama ruangan", "Kapasitas"],
    "matakuliah": ["Kode MK", "Nama Mata Kuliah", "SKS", "Jumlah Kelas"]
}

const popupHeaders = {};
const popupSection = document.createElement("section");
popupSection.classList.add("popup-window");
popupSection.innerHTML =
`Preview Data to Import
<section class="table-wrap">
    <table class="table">
        <thead>
            <tr>
            </tr>
        </thead>
        <tbody id="tbody"></tbody>
    </table>
</section>
<div>
<button class="btn-primary">Import</button>
<button class="btn-ghost">Cancel</button>
</div>`;
const thead = popupSection.querySelector("thead");
const tbody = popupSection.querySelector("tbody");
let lines, category;
popupSection.querySelector(".btn-primary").addEventListener("click", () =>
{
    // insert to db
    // showAlert jika database return error

    popupSection.remove();
    window.location.href("./${category}.html");
});
popupSection.querySelector(".btn-ghost").addEventListener("click", () =>
{
    popupSection.remove();
});

Object.keys(tableHeaders).forEach(key =>
{
    const tr = document.createElement("tr");
    tableHeaders[key].forEach(value =>
    {
        const column = document.createElement("th");
        column.textContent = value;
        tr.appendChild(column);
    });

    popupHeaders[key] = tr;
});

async function readCSV()
{
    try
    {
        const [fileHandle] = await window.showOpenFilePicker(pickerOpts);
        const file = await fileHandle.getFile();
        if (file.size > 5 * 1024 * 1024)
        {
            showAlert(listError, new Error("File size exceeds 5 MB"));
            return false;
        }
        const text = await file.text();

        return text;
    }
    catch (err)
    {
        if (err.name !== "AbortError") showAlert(listError, err);
        return false;
    }
}

function previewImportedData(lines)
{
    category = csvHeaders[lines[0]];
    thead.innerHTML = "";
    thead.appendChild(popupHeaders[category]);
    tbody.innerHTML = "";

    for (let i = 1; i < lines.length; i++)
    {
        const row = document.createElement("tr");
        lines[i].split(",").forEach(value =>
        {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });
        tbody.appendChild(row);
    }

    main.appendChild(popupSection);
}

export async function identifyCSV()
{
    const contents = await readCSV();
    if (contents)
    {
        lines = contents.split("\n").map((line) => line.trim());
        lines[0] = lines[0].toLowerCase();
        console.log(lines[0]);
        if (csvHeaders[lines[0]]) previewImportedData(lines);
        else showAlert(listError, new Error("Invalid CSV header"));
    }
}