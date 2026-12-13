import type { Kind } from "../src/types/recon";
type Inputs = Partial<Record<Kind, { file: string }>>;
export const samples = [
  {
    name: "Pune SaaS Startup",
    size: 120,
    summary: "Trace a ₹100 shortfall and review a missing GST invoice.",
  },
  {
    name: "Freelance Dev + Razorpay",
    size: 75,
    summary: "Compare split payments, a refund and two possible credits.",
  },
  {
    name: "D2C Store UPI Rush",
    size: 300,
    summary: "Separate repeated debits from failed and reversed UPI payments.",
  },
];
export function sample(i: number): Inputs {
  const bank = [
    [
      "Date,Narration,Chq./Ref.No.,Withdrawal Amt.,Deposit Amt.,Vendor",
      "Txn Date,Description,Ref No,Debit,Credit,Vendor",
      "Transaction Date,Transaction Remarks,UTR,Withdrawal Amount (INR),Deposit Amount (INR),Vendor",
    ][i],
  ];
  const gateway = [
    "settlement_id,settled_at,amount,fee,tax,refund,adjustment,settlement_utr,Vendor",
  ];
  const purchases = ["GSTIN,Invoice Number,Date,Vendor,CGST,SGST"];
  const gstr = [
    "GSTIN of supplier,Invoice No,Invoice Date,Trade Name,Central Tax,State/UT Tax",
  ];
  const add = (
    id: string,
    gross: number,
    fee: number,
    tax: number,
    ref: string,
    refund = 0,
    adjustment = 0,
    vendor = "Razorpay",
  ) =>
    gateway.push(
      [id, "2026-03-08", gross, fee, tax, refund, adjustment, ref, vendor].join(
        ",",
      ),
    );
  const post = (
    desc: string,
    ref: string,
    debit: string,
    credit: string,
    vendor: string,
  ) => bank.push(["09/03/26", desc, ref, debit, credit, vendor].join(","));
  const primary = "608712345601";
  add("set_MAR08_01", 6000, 120, 21.6, primary);
  add(
    "set_MAR08_01",
    4000,
    80,
    14.4,
    primary,
    i === 1 ? 500 : 0,
    i === 1 ? 50 : 0,
  );
  post(
    "NEFT/RAZORPAY/" + primary,
    primary,
    "",
    ["9664", "9314", "9764"][i],
    "Razorpay",
  );
  if (i === 0) {
    purchases.push("27ABCDE1234F1Z5,INV-2048,06-Mar-2026,Deccan Cloud,900,900");
    const invoice =
      "27ABCDE1234F2Z4,INV-2049,07-Mar-2026,Ledger Hosting,360,360";
    purchases.push(invoice);
    gstr.push(invoice);
  }
  if (i === 1) {
    add("set_DESIGN_87", 5000, 0, 0, "", 0, 0, "Lotus Studio");
    for (const ref of ["608765432101", "608765432102"])
      post("UPI/" + ref + "/Lotus Studio", ref, "", "5000", "Lotus Studio");
  }
  if (i === 2) {
    post("UPI/DR/608755500101", "608755500101", "890", "", "Dawn Packaging");
    post("REV-UPI-608755500101", "608755500101", "", "890", "Dawn Packaging");
    post("REV-UPI-608755500104", "608755500104", "", "120", "Metro Courier");
    for (const ref of ["608755500102", "608755500103"])
      post("UPI/" + ref, ref, "1240", "", "Mint Labels");
  }
  let left =
    samples[i].size -
    (bank.length + gateway.length + purchases.length + gstr.length - 4);
  if (left % 2) {
    post(
      "UPI/DR/608777777777/FAILED",
      "608777777777",
      "620",
      "",
      "Studio Rent",
    );
    left--;
  }
  for (let n = 0; n < left / 2; n++) {
    const ref = String(608800000000 + i * 1000 + n);
    const vendor = i === 2 ? ["PhonePe", "GPay"][n % 2] : "Razorpay";
    const amount = 500 + ((n * 329) % 7500);
    add(
      "set_" + (8030 + n),
      amount,
      i === 2 ? 0 : 10,
      i === 2 ? 0 : 1.8,
      ref,
      0,
      0,
      vendor,
    );
    post(
      (i === 2 ? "UPI/" : "NEFT/") + ref + "/" + vendor,
      ref,
      "",
      i === 2 ? String(amount) : String(amount - 12) + ".20",
      vendor,
    );
  }
  return Object.fromEntries(
    Object.entries({ bank, gateway, purchases, gstr })
      .filter(([, rows]) => rows.length > 1)
      .map(([k, rows]) => [k, { file: rows.join("\n") }]),
  );
}
