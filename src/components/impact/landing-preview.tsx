"use client";
import { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Braces, FileCode2, FlaskConical, GitBranch } from "lucide-react";

export function ImpactPreview() {
  const [step, setStep] = useState(0);
  const steps = ["Select a change", "Trace its importers", "Find candidate tests"];
  return (
    <div className="impact-preview">
      <div className="impact-preview-heading">
        <GitBranch size={16} />
        <span>THE POSSIBLE RIPPLE</span>
        <span>DEMO PREVIEW</span>
      </div>
      <div
        className="impact-preview-map"
        aria-label="Illustrated fixture path: money.ts is imported by totals.ts, which is re-exported through index.ts and used by Cart.tsx. A checkout test is connected transitively."
      >
        <svg viewBox="0 0 530 320" fill="none" aria-hidden="true">
          <path
            d="M90 105H260V72H420M260 105v145h160M90 105v145h170"
            stroke="#2d475c"
            strokeWidth="1.4"
          />
          <motion.path
            d={
              step === 0 ? "M90 105H260" : step === 1 ? "M90 105H260V72H420" : "M90 105H260v145h160"
            }
            stroke={step === 2 ? "#b2a4ed" : "#80dcd3"}
            strokeWidth="2"
            animate={{ opacity: 1 }}
          />
        </svg>
        <button
          className={`preview-node preview-change ${step === 0 ? "chosen" : ""}`}
          onClick={() => setStep(0)}
        >
          <Braces size={20} />
          <strong>money.ts</strong>
          <span>PROPOSED CHANGE</span>
        </button>
        <button
          className={`preview-node preview-dependent ${step === 1 ? "chosen" : ""}`}
          onClick={() => setStep(1)}
        >
          <FileCode2 size={18} />
          <strong>Cart.tsx</strong>
          <span>VIA TOTALS + BARREL</span>
        </button>
        <button
          className={`preview-node preview-test ${step === 2 ? "chosen" : ""}`}
          onClick={() => setStep(2)}
        >
          <FlaskConical size={18} />
          <strong>checkout.spec.tsx</strong>
          <span>TRANSITIVE CANDIDATE</span>
        </button>
        <span className="preview-middle-node">totals.ts</span>
        <span className="preview-caption">
          {steps[step]}
          <small>
            {step === 0
              ? "A file-level starting point."
              : step === 1
                ? "A supported static import path."
                : "Worth reviewing. Not a predicted failure."}
          </small>
        </span>
      </div>
      <div
        className="impact-preview-steps"
        role="group"
        aria-label="Explore the impact illustration"
      >
        {steps.map((label, index) => (
          <button key={label} aria-pressed={step === index} onClick={() => setStep(index)}>
            {index + 1}. {label}
          </button>
        ))}
      </div>
      <Link href="/lab/demo" className="impact-preview-footer">
        Open the guided, AST-derived fixture demo <span>NO LIVE METRICS</span>
      </Link>
    </div>
  );
}
