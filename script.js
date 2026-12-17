
// ==========================================
// A1LIA x A1PRIME | F1 TRAINING REPORT
// LIVE GOOGLE SHEETS + GOOGLE DRIVE INTEGRATION
// ==========================================

const API_URL = "https://f1-training-report.jointbranchtraining.workers.dev";

// ==========================================
// TODAY'S DATE
// ==========================================

const todayDateElement = document.getElementById("todayDate");
const today = new Date();

if (todayDateElement) {
  todayDateElement.textContent = today.toLocaleDateString("en-PH", {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
}

// ==========================================
// ELEMENT REFERENCES
// ==========================================

const dateSelector = document.getElementById("trainingDate");
const attendeeTable = document.getElementById("attendeeTable");
const attendeeCount = document.getElementById("attendeeCount");
const generateButton = document.getElementById("generateReport");
const reportStatus = document.getElementById("reportStatus");

let currentAttendees = [];
let activeDateKey = "";
let activeTrainingDate = "";

// ==========================================
// API COMMUNICATION
// ==========================================

async function callReportAPI(payload) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error(
      `The server returned an unreadable response (HTTP ${response.status}).`
    );
  }

  if (!response.ok || !result || result.ok !== true) {
    throw new Error(
      result && result.error
        ? result.error
        : `Request failed (HTTP ${response.status}).`
    );
  }

  return result.data;
}

// ==========================================
// DATE FORMATTING
// ==========================================

function formatDate(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(year, month - 1, day);

  return date.toLocaleDateString("en-PH", {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
}

// ==========================================
// INITIALIZE LIVE TRAINING DATA
// ==========================================

document.addEventListener("DOMContentLoaded", loadTrainingData);

async function loadTrainingData() {
  if (generateButton) generateButton.disabled = true;

  showStatus("Connecting to the training attendance database...");

  try {
    const data = await callReportAPI({
      action: "getReportData"
    });

    activeDateKey = data.dateKey || "";
    activeTrainingDate = data.trainingDate || "";

    currentAttendees = (data.attendees || []).map(attendee => ({
      row: Number(attendee.row),
      name: attendee.fullName || "",
      recruiter: attendee.recruiter || "",
      manager: attendee.unitManager || "",
      timeIn: normalizeTime(attendee.timeIn),
      timeOut: normalizeTime(attendee.timeOut),
      remarks: ""
    }));

    dateSelector.innerHTML = "";

    if (!activeDateKey) {
      dateSelector.disabled = true;
      addDateOption("", "No active training date");
      renderEmptyState("No active training date is currently available.");
      attendeeCount.textContent = "No active training date.";
      showStatus("No active training date was returned by the database.");
      return;
    }

    const displayedDate = data.trainingDate || formatDate(activeDateKey);

    const option = document.createElement("option");
    option.value = activeDateKey;
    option.textContent = displayedDate;

    dateSelector.appendChild(option);
    dateSelector.value = activeDateKey;
    dateSelector.disabled = true;

    console.log("Training date received:", data.trainingDate);
    console.log("Training date key:", activeDateKey);
    console.log("Training date selector:", dateSelector.value);

    renderAttendees();

    attendeeCount.textContent =
      `${currentAttendees.length} registered attendee(s)`;

    if (currentAttendees.length === 0) {
      showStatus(
        `Connected. Active training date: ${activeTrainingDate}. No attendees were found.`
      );
      return;
    }

    showStatus(
      `Connected to TRAINING DEPARTMENT. Loaded ${currentAttendees.length} attendee(s) for ${activeTrainingDate}.`
    );

    if (generateButton) generateButton.disabled = false;

  } catch (error) {
    console.error("Unable to load training data:", error);
    renderEmptyState("Unable to load attendees. Please refresh and try again.");
    attendeeCount.textContent = "Unable to load attendee data.";
    showStatus(`Connection error: ${error.message}`);
    if (generateButton) generateButton.disabled = true;
  }
}

function addDateOption(value, label) {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = label;
  dateSelector.appendChild(option);
}

function normalizeTime(value) {
  const text = String(value || "").trim();

  // HTML time inputs require HH:mm. Convert common spreadsheet display formats.
  const match = text.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
  if (!match) return "";

  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = (match[3] || "").toUpperCase();

  if (meridiem === "PM" && hours < 12) hours += 12;
  if (meridiem === "AM" && hours === 12) hours = 0;

  if (hours > 23 || minutes > 59) return "";

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

// ==========================================
// STATUS AND EMPTY STATE
// ==========================================

function showStatus(message) {
  if (reportStatus) reportStatus.textContent = message;
}

function renderEmptyState(message) {
  attendeeTable.innerHTML = `
    <tr>
      <td colspan="6" class="empty">${escapeHTML(message)}</td>
    </tr>
  `;
}

// ==========================================
// ATTENDEE TABLE
// ==========================================

function renderAttendees() {
  attendeeTable.innerHTML = "";

  if (currentAttendees.length === 0) {
    renderEmptyState("No registered attendees found for this training date.");
    return;
  }

  currentAttendees.forEach((attendee, index) => {
    const row = document.createElement("tr");

    row.innerHTML = `
      <td>${escapeHTML(attendee.name)}</td>
      <td>${escapeHTML(attendee.recruiter)}</td>
      <td>${escapeHTML(attendee.manager)}</td>
      <td>
        <input
          type="time"
          value="${escapeHTML(attendee.timeIn)}"
          data-index="${index}"
          data-field="timeIn"
          aria-label="Time in for ${escapeHTML(attendee.name)}"
        >
      </td>
      <td>
        <input
          type="time"
          value="${escapeHTML(attendee.timeOut)}"
          data-index="${index}"
          data-field="timeOut"
          aria-label="Time out for ${escapeHTML(attendee.name)}"
        >
      </td>
      <td>
        <input
          type="text"
          value=""
          data-index="${index}"
          data-field="remarks"
          placeholder="Enter remarks"
          aria-label="PDF-only remarks for ${escapeHTML(attendee.name)}"
        >
      </td>
    `;

    attendeeTable.appendChild(row);
  });
}

attendeeTable.addEventListener("input", event => {
  const input = event.target;

  if (!(input instanceof HTMLInputElement)) return;

  const index = Number(input.dataset.index);
  const field = input.dataset.field;

  if (
    Number.isInteger(index) &&
    currentAttendees[index] &&
    ["timeIn", "timeOut", "remarks"].includes(field)
  ) {
    currentAttendees[index][field] = input.value;
  }
});

// ==========================================
// PHOTO PREVIEWS
// ==========================================

const documentationSections = [
  {
    title: "Morning Session",
    inputId: "morningPhoto",
    previewId: "morningPreview",
    timeId: "morningTime"
  },
  {
    title: "Afternoon Session",
    inputId: "afternoonPhoto",
    previewId: "afternoonPreview",
    timeId: "afternoonTime"
  },
  {
    title: "Chat Box",
    inputId: "chatPhoto",
    previewId: "chatPreview",
    timeId: "chatTime"
  }
];

documentationSections.forEach(section => {
  const input = document.getElementById(section.inputId);
  const preview = document.getElementById(section.previewId);

  if (!input || !preview) return;

  input.addEventListener("change", () => {
    const file = input.files[0];

    if (preview.dataset.objectUrl) {
      URL.revokeObjectURL(preview.dataset.objectUrl);
      delete preview.dataset.objectUrl;
    }

    if (!file) {
      preview.hidden = true;
      preview.removeAttribute("src");
      return;
    }

    if (!file.type.startsWith("image/")) {
      alert("Please select a valid image file.");
      input.value = "";
      preview.hidden = true;
      preview.removeAttribute("src");
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    preview.src = objectUrl;
    preview.dataset.objectUrl = objectUrl;
    preview.hidden = false;
  });
});

// ==========================================
// IMAGE CONVERSION AND COMPRESSION
// ==========================================

function imageFileToJpeg(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      try {
        const maxDimension = 2000;
        const scale = Math.min(
          1,
          maxDimension / Math.max(image.naturalWidth, image.naturalHeight)
        );

        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

        const context = canvas.getContext("2d");
        if (!context) {
          throw new Error("Unable to prepare the uploaded image.");
        }

        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        const jpeg = canvas.toDataURL("image/jpeg", 0.82);
        URL.revokeObjectURL(objectUrl);

        resolve({
          data: jpeg,
          width: canvas.width,
          height: canvas.height
        });
      } catch (error) {
        URL.revokeObjectURL(objectUrl);
        reject(error);
      }
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Unable to read one of the uploaded images."));
    };

    image.src = objectUrl;
  });
}

function dataUrlToBase64(dataUrl) {
  const commaIndex = dataUrl.indexOf(",");
  if (commaIndex < 0) {
    throw new Error("Unable to prepare a file for upload.");
  }
  return dataUrl.slice(commaIndex + 1);
}

// ==========================================
// GENERATE, SAVE ATTENDANCE, AND UPLOAD FILES
// ==========================================

generateButton.addEventListener("click", generatePDF);

async function generatePDF() {
  if (!activeDateKey || currentAttendees.length === 0) {
    alert("No active training date or attendees are available.");
    return;
  }

  const incomplete = currentAttendees.filter(
    attendee => !attendee.timeIn || !attendee.timeOut
  );

  if (incomplete.length > 0) {
    alert(
      `${incomplete.length} attendee(s) still have incomplete Time In or Time Out.`
    );
    return;
  }

  const documentation = [];

  for (const section of documentationSections) {
    const input = document.getElementById(section.inputId);
    const file = input && input.files ? input.files[0] : null;
    const timeElement = document.getElementById(section.timeId);
    const time = timeElement ? timeElement.value : "";

    if (!file || !time) {
      alert(
        `Please upload a photo and enter the documentation time for ${section.title}.`
      );
      return;
    }

    documentation.push({
      title: section.title,
      file,
      time
    });
  }

  if (!window.jspdf || !window.jspdf.jsPDF) {
    alert(
      "The PDF library did not load. Check your internet connection and refresh the page."
    );
    return;
  }

  const originalButtonText = generateButton.textContent;

  try {
    generateButton.disabled = true;
    generateButton.textContent = "PREPARING REPORT...";
    showStatus("Preparing the attendance report...");

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF("p", "mm", "a4");

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    const red = [200, 16, 46];
    const dark = [37, 37, 37];
    const gray = [110, 110, 110];

    const selectedDate = activeDateKey;
    const formattedDate = formatDate(selectedDate);

    // PAGE 1: ATTENDANCE REPORT HEADER
    pdf.setFillColor(...red);
    pdf.rect(0, 0, pageWidth, 5, "F");

    pdf.setTextColor(...red);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(21);
    pdf.text("A1LIA x A1PRIME", 15, 22);

    pdf.setTextColor(...dark);
    pdf.setFontSize(13);
    pdf.text("TRAINING ATTENDANCE REPORT", 15, 31);

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    pdf.setTextColor(...gray);
    pdf.text("Training Date: " + formattedDate, 15, 41);

    pdf.setDrawColor(...red);
    pdf.setLineWidth(0.6);
    pdf.line(15, 47, pageWidth - 15, 47);

    pdf.setTextColor(...dark);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(12);
    pdf.text("ATTENDEE ATTENDANCE", 15, 58);

    const tableRows = currentAttendees.map(attendee => [
      attendee.name,
      attendee.recruiter,
      attendee.manager,
      attendee.timeIn,
      attendee.timeOut,
      attendee.remarks || "-"
    ]);

    pdf.autoTable({
      startY: 64,
      head: [[
        "FULL NAME",
        "RECRUITER",
        "UNIT MANAGER",
        "TIME IN",
        "TIME OUT",
        "REMARKS"
      ]],
      body: tableRows,
      theme: "grid",
      margin: {
        left: 15,
        right: 15,
        bottom: 18
      },
      styles: {
        font: "helvetica",
        fontSize: 7.5,
        cellPadding: 2.5,
        overflow: "linebreak",
        valign: "middle",
        textColor: dark,
        lineColor: [225, 225, 225],
        lineWidth: 0.2
      },
      headStyles: {
        fillColor: red,
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 7
      },
      alternateRowStyles: {
        fillColor: [248, 248, 248]
      },
      columnStyles: {
        0: { cellWidth: 35 },
        1: { cellWidth: 30 },
        2: { cellWidth: 30 },
        3: { cellWidth: 19 },
        4: { cellWidth: 19 },
        5: { cellWidth: "auto" }
      }
    });

    // DOCUMENTATION PAGES
    const uploadedPhotoPayloads = [];

    for (const section of documentation) {
      const image = await imageFileToJpeg(section.file);

      pdf.addPage();

      pdf.setFillColor(...red);
      pdf.rect(0, 0, pageWidth, 5, "F");

      pdf.setTextColor(...red);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(19);
      pdf.text("A1LIA x A1PRIME", 15, 22);

      pdf.setTextColor(...dark);
      pdf.setFontSize(14);
      pdf.text("SESSION DOCUMENTATION", 15, 33);

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      pdf.setTextColor(...gray);
      pdf.text("Training Date: " + formattedDate, 15, 42);

      pdf.setDrawColor(...red);
      pdf.line(15, 49, pageWidth - 15, 49);

      pdf.setTextColor(...dark);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(15);
      pdf.text(section.title.toUpperCase(), 15, 63);

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(11);
      pdf.setTextColor(...gray);
      pdf.text("Documentation Time: " + section.time, 15, 73);

      const maxWidth = pageWidth - 30;
      const maxHeight = 195;

      const ratio = Math.min(
        maxWidth / image.width,
        maxHeight / image.height
      );

      const imageWidth = image.width * ratio;
      const imageHeight = image.height * ratio;
      const imageX = (pageWidth - imageWidth) / 2;
      const imageY = 85;

      pdf.setDrawColor(225, 225, 225);
      pdf.roundedRect(
        imageX - 1,
        imageY - 1,
        imageWidth + 2,
        imageHeight + 2,
        2,
        2,
        "S"
      );

      pdf.addImage(
        image.data,
        "JPEG",
        imageX,
        imageY,
        imageWidth,
        imageHeight
      );

      uploadedPhotoPayloads.push({
        name: `${section.title.toUpperCase().replace(/\s+/g, "_")}.jpg`,
        mimeType: "image/jpeg",
        base64: dataUrlToBase64(image.data),
        section: section.title
      });
    }

    // FOOTER AND PAGE NUMBERS
    const totalPages = pdf.internal.getNumberOfPages();

    for (let page = 1; page <= totalPages; page++) {
      pdf.setPage(page);

      pdf.setDrawColor(220, 220, 220);
      pdf.line(15, pageHeight - 13, pageWidth - 15, pageHeight - 13);

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      pdf.setTextColor(...gray);

      pdf.text(
        "A1LIA x A1PRIME BRANCH | TRAINING ATTENDANCE REPORT",
        15,
        pageHeight - 8
      );

      pdf.text(
        `Page ${page} of ${totalPages}`,
        pageWidth - 15,
        pageHeight - 8,
        { align: "right" }
      );
    }

    const filename =
      formattedDate.toUpperCase() + " TRAINING REPORT.pdf";

    // Build the PDF as a data URL so it can be uploaded to Drive.
    const pdfDataUrl = pdf.output("datauristring");
    const pdfPayload = {
      name: filename,
      mimeType: "application/pdf",
      base64: dataUrlToBase64(pdfDataUrl)
    };

    // STEP 1: Save Time In and Time Out to TRAINING DEPARTMENT E:F.
    generateButton.textContent = "SAVING ATTENDANCE...";
    showStatus("Saving Time In and Time Out to TRAINING DEPARTMENT...");

    const attendanceRecords = currentAttendees.map(attendee => ({
      row: attendee.row,
      fullName: attendee.name,
      recruiter: attendee.recruiter,
      unitManager: attendee.manager,
      timeIn: attendee.timeIn,
      timeOut: attendee.timeOut
    }));

    const attendanceResult = await callReportAPI({
      action: "saveAttendance",
      dateKey: activeDateKey,
      records: attendanceRecords
    });

    // STEP 2: Save the combined PDF and individual photos to Drive.
    generateButton.textContent = "UPLOADING TO DRIVE...";
    showStatus(
      `Attendance saved (${attendanceResult.updatedCount} attendee(s)). Uploading PDF and photos to SESSION...`
    );

    const fileResult = await callReportAPI({
      action: "saveReportFiles",
      dateKey: activeDateKey,
      pdf: pdfPayload,
      photos: uploadedPhotoPayloads
    });

    // Also provide a local copy after the Drive upload succeeds.
    pdf.save(filename);

    showStatus(
      `Completed. Attendance saved and report uploaded to Google Drive. PDF: ${fileResult.pdf.name}.`
    );

    alert(
      "Training report completed successfully.\n\n" +
      `Attendance records saved: ${attendanceResult.updatedCount}\n` +
      `PDF saved: ${fileResult.pdf.name}\n` +
      `Photos saved: ${fileResult.photos.length}\n\n` +
      "The files are in the SESSION folder under the training date."
    );

  } catch (error) {
    console.error("Training report error:", error);

    showStatus(`Unable to complete the report: ${error.message}`);

    alert(
      "The report could not be completed.\n\n" +
      error.message +
      "\n\nPlease check the status message before trying again."
    );

  } finally {
    generateButton.disabled = currentAttendees.length === 0;
    generateButton.textContent = originalButtonText;
  }
}

// ==========================================
// HTML ESCAPING
// ==========================================

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}
