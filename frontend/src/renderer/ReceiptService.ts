import jsPDF from 'jspdf';
import 'jspdf-autotable';

// Extend jsPDF with autotable types
interface jsPDFWithAutoTable extends jsPDF {
    autoTable: (options: any) => jsPDF;
}

export const generateReceipt = async (sale: any, logoBase64?: string) => {
    const doc = new jsPDF() as jsPDFWithAutoTable;

    // Add Logo
    if (logoBase64) {
        try {
            doc.addImage(logoBase64, 'JPEG', 10, 10, 40, 15);
        } catch (e) {
            console.error("Error adding logo to PDF:", e);
        }
    }

    // Header Info
    doc.setFontSize(22);
    doc.setTextColor(40);
    doc.text("BON DE COMMANDE", 105, 25, { align: 'center' });

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text("Datex Solutions", 10, 35);
    doc.text("123 PC Store Street, Tech City", 10, 40);
    doc.text("Phone: +123 456 789", 10, 45);

    // Sale Info
    doc.setFontSize(12);
    doc.setTextColor(0);
    doc.text(`N° Commande: ${sale.id || 'N/A'}`, 150, 35);
    doc.text(`Date: ${new Date().toLocaleString()}`, 150, 42);
    doc.text(`Client: ${sale.client_name || 'Client de passage'}`, 150, 49);

    // Items Table
    const tableRows = sale.items.map((item: any) => [
        item.product_name || `Product #${item.product}`,
        item.quantity,
        `$${item.unit_price.toFixed(2)}`,
        `$${(item.quantity * item.unit_price).toFixed(2)}`
    ]);

    doc.autoTable({
        startY: 60,
        head: [['Désignation', 'Qté', 'Prix Unitaire', 'Total']],
        body: tableRows,
        theme: 'striped',
        headStyles: { fillColor: [41, 128, 185], textColor: 255 },
        styles: { fontSize: 10, cellPadding: 3 },
        columnStyles: {
            0: { cellWidth: 'auto' },
            1: { halign: 'center' },
            2: { halign: 'right' },
            3: { halign: 'right' }
        }
    });

    const finalY = (doc as any).lastAutoTable.finalY + 10;

    // Totals
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text(`Total HT: $${sale.total_amount.toFixed(2)}`, 140, finalY);
    doc.text(`Net à Payer: $${sale.total_amount.toFixed(2)}`, 140, finalY + 7);

    // Footer
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100);
    doc.text("Merci de votre confiance !", 105, 280, { align: 'center' });

    // Download PDF
    doc.save(`bon_de_commande_${sale.id || Date.now()}.pdf`);
};
