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
    "nama_ruangan,kapasitas_ruangan": "ruangan",
    "kode_mk,nama_mk,sks": "matakuliah"
};

const tableHeaders =
{
    "dosen": ["nama", "nip", "email"],
    "mahasiswa": ["nama", "npm", "email"],
    "ruangan": ["nama_ruangan", "kapasitas_ruangan"],
    "matakuliah": ["kode_mk", "nama_mata_kuliah", "sks"]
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
const confirmImport = popupSection.querySelector(".btn-primary");
const thead = popupSection.querySelector("thead");
const tbody = popupSection.querySelector("tbody");
let lines, category;
confirmImport.addEventListener("click", async () =>
{
    confirmImport.textContent = "Memproses...";
    let res;
    const targetAPI = (category === "dosen" || category === "mahasiswa") ? "user" : category;

    let i, j;
    // insert to db
    for (i = 1; i < lines.length; i++)
    {
        const body = {};
        const line = lines[i].split(",");
        for (j = 0; j < tableHeaders[category].length; j++)
        {
            body[tableHeaders[category][j]] = line[j] ? line[j] : null;
        }

        if (category === "dosen")
        {
            body.role = "DOSEN";
            body.password = "placeholder";
        }
        else if (category === "mahasiswa")
        {
            body.role = "MAHASISWA";
            body.password = "placeholder";
        }

        res = await fetch(`/api/${targetAPI}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });

        const log = await res.json();
        console.log(log.message);
        if (res.status === 401) { location.replace("/login.html"); return; }
    }

    popupSection.remove();
    window.location.href = `./${category}.html`;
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

let validHeaders = "";
let separator = "";
Object.keys(csvHeaders).forEach(key =>
{
    validHeaders += `${separator}"${key}"`;
    separator = ", ";
});


async function readCSV()
{
    try
    {
        const [fileHandle] = await window.showOpenFilePicker(pickerOpts);
        const file = await fileHandle.getFile();
        // 5 MB = 5 * 1024 * 1024 B = 5242880 B
        if (file.size > 5242880)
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

    let i, j;
    for (i = 1; i < lines.length; i++)
    {
        const row = document.createElement("tr");
        const line = lines[i].split(",");
        for (j = 0; j < tableHeaders[category].length; j++)
        {
            const cell = document.createElement("td");
            cell.textContent = line[j];
            row.appendChild(cell);
        };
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
        else showAlert(listError, new Error(`Header CSV tidak valid. Header yang valid: ${validHeaders}`));
    }
}