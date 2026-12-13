# CSV field guide

Use UTF-8 comma-delimited files with one header row. Quote amounts containing commas. Load one file per selected category. The bank can be checked independently. A gateway report requires a bank statement, and GST review needs both invoice sources. Keep identifiers as text including leading zeroes. Map unfamiliar headers in the import form. Remove report titles, totals and blank columns first.

|Source|Fields|
|---|---|
|Bank|Date, Narration or Description, signed Amount or Debit / Credit. Optional UTR or Chq./Ref.No., Vendor. ICICI Withdrawal Amount and Deposit Amount, HDFC Withdrawal Amt. and Deposit Amt., SBI Txn Date supported.|
|Gateway / UPI|Settlement ID, Date, Amount (gross in rupees), optional UTR, Vendor, Fee excluding GST, Tax, Refund, Adjustment. Use positive fees, tax and refunds and a signed adjustment. Allocate deductions once. Enter each payment as one row. For UPI collections use the payment ID as a unique settlement ID.|
|Purchase register and GSTR-2B|GSTIN, Invoice Number, Tax or component amounts IGST / CGST / SGST / Cess. Optional Date and Vendor. Use one row per invoice, no tax-rate lines or credit notes.|

Expected = sum of gross − fees − fee GST − refunds + adjustments. Use rupees for all amounts, including gateway reports (convert exports expressed in paise first). Blank deductions count as zero. With fee simulation enabled, only batches without any fee or tax entries use the selected rate, rounding each positive deduction half-up to the nearest paisa. Estimated deductions always require review. Confirm the applicable rates from your agreement.

Use DD/MM/YY (2000–2099), DD/MM/YYYY, DD-MMM-YYYY or ISO YYYY-MM-DD. When a time is supplied use HH:mm or HH:mm:ss in the same local zone for all rows. Without time, intervals use midnight. Accept ₹, INR, valid Indian or Western grouping, parentheses, trailing Dr or Cr and up to two fractional digits.
