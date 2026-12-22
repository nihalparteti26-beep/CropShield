import React from "react";
import { ShieldCheck, Workflow, ScanSearch, SlidersHorizontal } from "lucide-react";

export const AboutPage: React.FC = () => {
  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6 animate-fadeIn">
      <div className="bg-white rounded-3xl p-7 border border-[#dce8de] shadow-xs space-y-4">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-9 h-9 text-[#174F35]" />
          <div>
            <h1 className="text-2xl font-extrabold text-[#174F35]">About CropShield</h1>
            <p className="text-xs text-[#287A4B] font-bold">
              Protect Your Crops. Optimise Your Resources. Empower Your Farming.
            </p>
          </div>
        </div>
        <p className="text-sm text-[#395141] leading-relaxed">
          CropShield is an AI-powered agricultural decision-support platform built for Indian farmers.
          Most apps stop at identifying a crop disease—leaving farmers unsure how to act when water or
          budget is tight. CropShield connects <strong>CropSense AI</strong> (uncertainty-aware crop health
          analysis) directly with <strong>AgriBalance</strong> (Linear Programming multi-crop water & budget
          optimisation) through our <strong>Crop-to-Resource Intelligence Loop</strong>.
        </p>

        <div className="grid md:grid-cols-3 gap-4 pt-2">
          <div className="p-4 rounded-2xl bg-[#F7FAF7] border border-[#dce8de]">
            <ScanSearch className="w-6 h-6 text-[#174F35] mb-2" />
            <h3 className="font-bold text-sm text-[#174F35]">Uncertainty-Aware AI</h3>
            <p className="text-xs text-[#4D6354] mt-1">
              Honest Top-3 ranked causes, automatic low-confidence flags, and expert verification routing.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-[#F7FAF7] border border-[#dce8de]">
            <SlidersHorizontal className="w-6 h-6 text-[#E99A36] mb-2" />
            <h3 className="font-bold text-sm text-[#174F35]">SciPy HiGHS LP Optimiser</h3>
            <p className="text-xs text-[#4D6354] mt-1">
              Mathematically protects sensitive growth stages without ever exceeding available water or money.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-[#F7FAF7] border border-[#dce8de]">
            <Workflow className="w-6 h-6 text-[#287A4B] mb-2" />
            <h3 className="font-bold text-sm text-[#174F35]">Multilingual & Voice Ready</h3>
            <p className="text-xs text-[#4D6354] mt-1">
              English, Hindi, and Malwi UI + Kisan Saathi AI assistant with speech-to-text and read-aloud.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
