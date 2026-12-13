import { useEffect, useRef } from "react";
import {
  ArrowRight,
  ArrowDown,
  ShieldCheck,
  LockKeyhole,
  FileInput,
  ScanLine,
  FileCheck2,
  ChevronDown,
  ArrowUp,
  Equal,
  Split,
  ReceiptText,
} from "lucide-react";
import { Hands } from "./HalftoneHandsCanvas";

const workflow = [
  {
    icon: FileInput,
    title: "Bring your files",
    text: "Select a bank statement and gateway report, or compare your purchase register with GSTR-2B. Check how each column maps.",
  },
  {
    icon: ScanLine,
    title: "Check the details",
    text: "Review dates, row counts and missing references. Correct errors before comparing the records.",
  },
  {
    icon: FileCheck2,
    title: "Trace the difference",
    text: "Open a result to see the calculation and its original rows. Export the records you need as a CSV.",
  },
];
const faq = [
  [
    "Which files can I use?",
    "Choose UTF-8 CSV files with a single header row and amounts in rupees. Common HDFC, SBI, ICICI and Razorpay columns are detected automatically. Map other column names in the studio.",
  ],
  [
    "Can I start with just a bank statement?",
    "Yes. You can check for possible duplicate debits and reversals. Add a gateway report for settlement matching. For GST comparisons, supply both your purchase register and GSTR-2B for the same period.",
  ],
  [
    "How does a settlement match?",
    "Payments are grouped by settlement ID. The worker subtracts fees, fee tax and refunds and adds signed adjustments. A unique shared reference links the net amount to a bank credit. A close amount or similar vendor name alone always needs review.",
  ],
  [
    "Does a missing invoice guarantee tax credit?",
    "No. Potential ITC uses only documented tax on a purchase record missing from the supplied statement. Review the period, supplier and eligibility with your adviser.",
  ],
  [
    "Can I work offline?",
    "Yes. Keep this tab open after loading, or open the portable HTML file directly. Refreshing or closing the tab clears the session. Export any records you want to keep first.",
  ],
];
function Lines() {
  return (
    <svg className="lines" viewBox="0 0 500 250" aria-hidden="true">
      {Array.from({ length: 21 }, (_, i) => {
        const y = 20 + i * 10;
        const d =
          "M0 " +
          y +
          " C180 " +
          y +
          " 148 " +
          (240 - y) +
          " 250 125 S358 " +
          (250 - y) +
          " 500 " +
          (250 - y);
        return (
          <g key={i}>
            <path d={d} />
            <path
              d={d}
              className="pulseLine"
              style={{ animationDelay: -i * 0.17 + "s" }}
            />
          </g>
        );
      })}
      <circle cx="250" cy="125" r="27" fill="#111" />
      <path
        d="M232 126h10l6 -12 6 22 5 -10h9"
        stroke="#fff"
        strokeWidth="2"
        fill="none"
      />
    </svg>
  );
}
export function Landing({ launch }: { launch: () => void }) {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("shown");
            observer.unobserve(entry.target);
          }
        }),
      { rootMargin: "0px 0px -5% 0px" },
    );
    root
      .current!.querySelectorAll(".reveal")
      .forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);
  return (
    <main ref={root} className="landing">
      <section className="hero">
        <Hands />
        <div className="intro">
          <div className="eyebrow">
            <i /> Private reconciliation studio
          </div>
          <h1>
            <span>Every rupee</span>
            <br />
            accounted for.
          </h1>
          <p>
            Match bank credits to UPI settlements and check GST
            <br className="desk" /> invoices without sending your files
            anywhere.
          </p>
          <div className="cta">
            <button className="pill glow" onClick={launch}>
              Launch Studio <ArrowRight size={19} />
            </button>
            <div className="local">
              <LockKeyhole size={13} /> No login required
            </div>
          </div>
        </div>
        <button
          className="trust"
          onClick={() => document.getElementById("workflow")?.scrollIntoView()}
        >
          Explore the workflow <ArrowDown size={15} />
        </button>
      </section>
      <section className="wrap block" id="workflow">
        <div className="sectionTitle reveal">
          <div>
            <span className="eyebrow">01 &nbsp; / &nbsp; Workflow</span>
            <h2>From CSV to clarity.</h2>
          </div>
          <Lines />
        </div>
        <div className="triptych">
          {workflow.map(({ title, text, icon: Icon }, i) => (
            <div
              key={title}
              className="reveal"
              style={{ transitionDelay: i * 90 + "ms" }}
            >
              <div className="row">
                <Icon size={28} strokeWidth={1.6} />
                <span className="mono">0{i + 1}</span>
              </div>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="features" id="features">
        <div className="wrap block split">
          <div className="reveal">
            <span className="eyebrow">02 &nbsp; / &nbsp; Checks</span>
            <h2>
              Follow the money.
              <br />
              <span>Keep the evidence.</span>
            </h2>
            <div className="print" aria-hidden="true">
              {Array.from({ length: 38 }, (_, i) => (
                <i
                  key={i}
                  style={{
                    animationDelay: -i * 0.15 + "s",
                    height: Math.floor(36 + Math.sin(i * 0.25) * 23) + "%",
                  }}
                />
              ))}
            </div>
          </div>
          <div className="checks reveal">
            <section>
              <Equal />
              <div>
                <h3>Gateway settlements</h3>
                <p>
                  See gross payments, fees, tax, refunds and adjustments
                  alongside the amount your bank credited.
                </p>
              </div>
            </section>
            <section>
              <Split />
              <div>
                <h3>Duplicate and reversal checks</h3>
                <p>
                  Separate linked reversals from repeated debits. Inspect the
                  references before deciding what needs action.
                </p>
              </div>
            </section>
            <section>
              <ReceiptText />
              <div>
                <h3>GST invoice review</h3>
                <p>
                  Compare GSTIN, invoice number and recorded tax. Investigate
                  absent invoices and mismatched amounts.
                </p>
              </div>
            </section>
          </div>
        </div>
      </section>
      <section id="privacy" className="wrap block split privacy reveal">
        <div>
          <span className="eyebrow">03 &nbsp; / &nbsp; Privacy</span>
          <h2>
            Your files stay
            <br />
            on your device.
          </h2>
        </div>
        <div>
          <ShieldCheck size={35} strokeWidth={1.5} />
          <p>
            Parsing, matching and exports happen in your browser. No account,
            cloud storage or analytics. Clear the session when you finish.
            Exported files remain on your device.
          </p>
        </div>
      </section>
      <section className="wrap block split questions" id="faq">
        <div className="reveal">
          <div className="eyebrow">04 &nbsp; / &nbsp; FAQ</div>
          <h2>Before you begin.</h2>
        </div>
        <div className="reveal">
          {faq.map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <ChevronDown size={19} />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
      <footer className="wrap">
        <div className="row">
          <b>TallyPulse</b>
          <button className="pill" onClick={launch}>
            Launch Studio <ArrowRight size={16} />
          </button>
        </div>
        <div className="row">
          <span>Private reconciliation for Indian businesses</span>
          <button onClick={() => window.scrollTo(0, 0)}>
            Back to top <ArrowUp size={15} />
          </button>
        </div>
      </footer>
    </main>
  );
}
