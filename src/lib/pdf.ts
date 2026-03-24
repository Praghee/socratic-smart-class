import jsPDF from "jspdf";

/**
 * Generates a Short Notes PDF containing bulleted notes and a mind map image.
 * @param topic The lesson topic
 * @param bulleted_notes Array of strings containing notes
 * @param mind_map_url Optional URL of the mind map image
 * @param download If true, the browser will download the PDF
 * @returns A promise that resolves to the PDF as a base64 string
 */
export async function generateShortNotesPDF(
  topic: string,
  bulleted_notes: string[],
  mind_map_url?: string,
  download: boolean = false
): Promise<string> {
  const pdf = new jsPDF("p", "pt", "a4");

  // Title
  pdf.setFontSize(24);
  pdf.setTextColor(15, 23, 42); // slate-900
  pdf.text("Short Notes", 40, 60);

  // Horizontal line
  pdf.setLineWidth(1);
  pdf.setDrawColor(226, 232, 240); // slate-200
  pdf.line(40, 75, 550, 75);

  let yOffset = 100;
  pdf.setFontSize(10.5);
  pdf.setTextColor(51, 65, 85);

  // Bulleted notes
  if (bulleted_notes && bulleted_notes.length > 0) {
    bulleted_notes.forEach((note) => {
      const lines = pdf.splitTextToSize(`• ${note}`, 500);
      pdf.text(lines, 40, yOffset);
      yOffset += (lines.length * 14) + 8;
    });
  }

  yOffset = Math.max(yOffset + 20, 420);

  // Mind map image
  if (mind_map_url) {
    pdf.setFontSize(18);
    pdf.setTextColor(15, 23, 42);
    pdf.text("Mind Map", 40, yOffset);
    yOffset += 25;

    const availableHeight = 820 - yOffset;
    const imgWidth = 515;
    const imgHeight = Math.min(300, availableHeight);

    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = mind_map_url;
      await new Promise((resolve) => {
        img.onload = resolve;
        img.onerror = resolve; // Continue even if image fails
      });

      pdf.addImage(img, "JPEG", 40, yOffset, imgWidth, imgHeight);
    } catch (err) {
      console.error("Failed to add image to PDF:", err);
    }
  }

  const fileName = `Socratic_Notes_${topic.replace(/\s+/g, '_')}.pdf`;

  if (download) {
    pdf.save(fileName);
  }

  // Generate base64
  const pdfBlob = pdf.output("blob");
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(pdfBlob);
    reader.onload = () => {
      const base64 = (reader.result as string).split(',')[1];
      resolve(base64);
    };
    reader.onerror = (error) => reject(error);
  });
}
