import React, { useState } from "react";
import {
  ScanSearch,
  SlidersHorizontal,
  ArrowRight,
  CloudSun,
  Bot,
  Users,
  CheckCircle2,
  Droplets,
  IndianRupee,
  ShieldCheck,
  Sparkles,
  ChevronDown,
  Mail,
  Phone,
  MapPin,
  Send,
  Star,
  Workflow,
} from "lucide-react";
import { useI18n } from "../i18n/I18nContext";

interface LandingPageProps {
  onNavigate: (page: string, params?: any) => void;
  onDemoLogin: (role: "farmer" | "expert" | "admin") => Promise<void> | void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate, onDemoLogin }) => {
  const { t } = useI18n();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [contactForm, setContactForm] = useState({ name: "", phone: "", message: "" });
  const [contactSent, setContactSent] = useState(false);

  const faqs = [
    {
      q: "How does the Crop-to-Resource Intelligence Loop work?",
      a: "When CropSense AI detects a crop issue (such as heat stress, fungal spot, or nutrient deficiency), it combines weather and soil context and sends an actionable signal to AgriBalance. Our Linear Programming optimiser then adjusts water and budget across all your crops—without assuming every problem is solved by adding more water.",
    },
    {
      q: "What if CropSense AI is uncertain about a leaf photo?",
      a: "CropShield implements uncertainty-aware diagnosis. Whenever image lighting is poor, contrast is low, or top causes are close in probability, it displays a visible uncertainty warning, asks follow-up questions, and queues the scan for an Agricultural Expert to verify.",
    },
    {
      q: "Does AgriBalance ever allocate more water or money than I have?",
      a: "Never. AgriBalance uses SciPy HiGHS Linear Programming with strict capacity constraints so total allocated water and budget never exceed your available farm water and budget.",
    },
    {
      q: "Can I use CropShield in Hindi or regional languages like Malwi?",
      a: "Yes! Switch between English, Hindi, and Malwi at any time from the top navigation bar without losing your form inputs or page state. Voice assistant supports Hindi and English speech.",
    },
  ];

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.name.trim() || !contactForm.message.trim()) return;
    setContactSent(true);
    setContactForm({ name: "", phone: "", message: "" });
  };

  return (
    <div className="bg-[#F7FAF7] text-[#243329]">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#174F35] via-[#1D6041] to-[#287A4B] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid lg:grid-cols-2 gap-10 items-center">
          <div className="space-y-6 animate-fadeIn">
            <div className="inline-flex items-center gap-2 bg-[#123D29]/80 border border-[#3FA36A]/50 px-3.5 py-1.5 rounded-full text-xs font-bold text-[#E8F3EA]">
              <Sparkles className="w-3.5 h-3.5 text-[#E99A36]" />
              <span>AI Crop Health + Linear Programming Resource Optimisation</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              {t("heroHeading")}
            </h1>

            <p className="text-base sm:text-lg text-[#DCF0E0] max-w-xl leading-relaxed">
              {t("heroSubheading")}
            </p>

            <div className="flex flex-wrap gap-3.5 pt-1">
              <button
                onClick={() => onNavigate("cropsense")}
                className="flex items-center gap-2 bg-[#E99A36] hover:bg-[#d88926] text-[#17281D] font-extrabold px-6 py-3.5 rounded-2xl shadow-md hover:shadow-lg transition-all cursor-pointer text-sm"
              >
                <ScanSearch className="w-5 h-5" />
                <span>{t("heroBtnCrop")}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => onNavigate("agribalance")}
                className="flex items-center gap-2 bg-white hover:bg-[#E8F3EA] text-[#174F35] font-extrabold px-6 py-3.5 rounded-2xl shadow-md transition-all cursor-pointer text-sm"
              >
                <SlidersHorizontal className="w-5 h-5" />
                <span>{t("heroBtnResource")}</span>
              </button>
            </div>

            {/* Instant Hackathon Demo Launcher */}
            <div className="pt-3 border-t border-white/15">
              <p className="text-xs text-[#BFE0C7] font-semibold mb-2">
                Hackathon Demo Mode (Instant Role Preview):
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => Promise.resolve(onDemoLogin("farmer")).catch(() => {})}
                  className="text-xs font-bold bg-[#123D29] hover:bg-[#0D2E1E] border border-[#3FA36A] px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
                >
                  🌾 Demo Farmer (Wheat, Soybean, Rice, Maize)
                </button>
                <button
                  onClick={() => Promise.resolve(onDemoLogin("expert")).catch(() => {})}
                  className="text-xs font-bold bg-[#123D29] hover:bg-[#0D2E1E] border border-[#3FA36A] px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
                >
                  🩺 Demo Agri Expert
                </button>
                <button
                  onClick={() => Promise.resolve(onDemoLogin("admin")).catch(() => {})}
                  className="text-xs font-bold bg-[#123D29] hover:bg-[#0D2E1E] border border-[#3FA36A] px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
                >
                  🛡️ Demo Admin HQ
                </button>
              </div>
            </div>
          </div>

          <div className="relative">
            <div className="rounded-3xl overflow-hidden shadow-2xl border-4 border-white/20 bg-[#123D29]">
              <img
                src="/images/hero-smart-farming.jpg"
                alt="Indian farmer monitoring crops with CropShield AI"
                className="w-full h-[320px] sm:h-[380px] object-cover"
              />
            </div>
            <div className="mt-4 sm:mt-0 sm:absolute sm:-bottom-4 sm:left-6 sm:right-6 bg-white text-[#243329] rounded-2xl p-4 shadow-xl border border-[#d6e4d9] flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#287A4B]">
                  CropShield Defining USP
                </p>
                <p className="text-xs sm:text-sm font-bold text-[#174F35] mt-0.5">
                  {t("uspQuote")}
                </p>
              </div>
              <ShieldCheck className="w-9 h-9 text-[#E99A36] shrink-0" />
            </div>
          </div>
        </div>
      </section>

      {/* 2. HOW CROPSHIELD WORKS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-16 pb-10">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#287A4B] bg-[#E8F3EA] px-3 py-1 rounded-full">
            Step-by-Step Decision Support
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#174F35] mt-3">
            How CropShield Works
          </h2>
          <p className="text-sm text-[#4D6354] mt-2">
            Built for Indian farmers—simple inputs, explainable AI, and mathematically sound resource allocation.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              step: "01",
              title: "Capture Crop Photo",
              desc: "Upload or take a photo of a leaf, stem, or fruit along with soil & weather context.",
              icon: ScanSearch,
            },
            {
              step: "02",
              title: "Uncertainty-Aware AI",
              desc: "CropSense ranks top 3 causes (disease, deficiency, weather stress) and flags low confidence for experts.",
              icon: ShieldCheck,
            },
            {
              step: "03",
              title: "LP Resource Engine",
              desc: "AgriBalance distributes limited water & budget across Wheat, Soybean, Rice, and Maize.",
              icon: SlidersHorizontal,
            },
            {
              step: "04",
              title: "Act with Clarity",
              desc: "Follow explainable steps, ask Kisan Saathi by voice, and download your PDF plan.",
              icon: CheckCircle2,
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.step}
                className="bg-white rounded-2xl p-6 border border-[#dce8de] shadow-xs hover:shadow-md transition-all"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="w-11 h-11 rounded-2xl bg-[#E8F3EA] text-[#174F35] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-black text-[#E99A36] bg-[#FFF5E8] px-2.5 py-1 rounded-full">
                    STEP {card.step}
                  </span>
                </div>
                <h3 className="font-bold text-base text-[#174F35]">{card.title}</h3>
                <p className="text-xs text-[#4D6354] mt-2 leading-relaxed">{card.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3 & 4. CROPSENSE AI + AGRIBALANCE FEATURES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl p-7 border border-[#dce8de] shadow-xs">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 rounded-2xl bg-[#E8F3EA] text-[#174F35] flex items-center justify-center">
              <ScanSearch className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-[#287A4B] uppercase tracking-wider">Module 1</span>
              <h3 className="text-xl font-extrabold text-[#174F35]">CropSense AI Health Detection</h3>
            </div>
          </div>
          <ul className="space-y-2.5 text-sm text-[#395141]">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#287A4B] shrink-0 mt-0.5" />
              <span>Evaluates Plant Diseases, Nutrient Deficiencies, Weather Stress, and Healthy Crops.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#287A4B] shrink-0 mt-0.5" />
              <span>Displays Top-3 ranked causes with model confidence scores and transparent demo/model mode tags.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#287A4B] shrink-0 mt-0.5" />
              <span>Uncertainty detection requests sharper images, soil context, and Expert Verification.</span>
            </li>
          </ul>
          <button
            onClick={() => onNavigate("cropsense")}
            className="mt-6 inline-flex items-center gap-2 text-xs font-extrabold text-white bg-[#174F35] hover:bg-[#287A4B] px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
          >
            <span>Open CropSense AI</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="bg-white rounded-3xl p-7 border border-[#dce8de] shadow-xs">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 rounded-2xl bg-[#FFF5E8] text-[#B86A0F] flex items-center justify-center">
              <SlidersHorizontal className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-[#B86A0F] uppercase tracking-wider">Module 2</span>
              <h3 className="text-xl font-extrabold text-[#174F35]">AgriBalance Resource Optimiser</h3>
            </div>
          </div>
          <ul className="space-y-2.5 text-sm text-[#395141]">
            <li className="flex items-start gap-2">
              <Droplets className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
              <span>Powered by Python SciPy HiGHS Linear Programming—never exceeds available water or money.</span>
            </li>
            <li className="flex items-start gap-2">
              <IndianRupee className="w-4 h-4 text-[#E99A36] shrink-0 mt-0.5" />
              <span>Interactive What-If Scenario Simulator comparing Normal vs Drought & Reduced Budget.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#287A4B] shrink-0 mt-0.5" />
              <span>Fixed vs Smart LP allocation charts, plain-language explanations, and downloadable PDF reports.</span>
            </li>
          </ul>
          <button
            onClick={() => onNavigate("agribalance")}
            className="mt-6 inline-flex items-center gap-2 text-xs font-extrabold text-[#17281D] bg-[#E99A36] hover:bg-[#d88926] px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
          >
            <span>Open AgriBalance Optimiser</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* 5. CROP-TO-RESOURCE INTELLIGENCE LOOP */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="bg-[#E8F3EA] border-2 border-[#b4d6bc] rounded-3xl p-6 sm:p-8 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold bg-[#174F35] text-white px-3 py-1 rounded-full">
                <Workflow className="w-3.5 h-3.5 text-[#E99A36]" />
                MAIN INNOVATION
              </span>
              <h2 className="text-2xl font-extrabold text-[#174F35] mt-2">
                The Crop-to-Resource Intelligence Loop
              </h2>
              <p className="text-sm text-[#355A43] mt-1 max-w-2xl">
                CropSense doesn&apos;t stop at naming a disease—it automatically evaluates water trade-offs across every crop on your farm.
              </p>
            </div>
            <img
              src="/images/crop-monitoring.jpg"
              alt="Smart crop monitoring and drip irrigation"
              className="w-36 h-24 rounded-2xl object-cover border-2 border-white shadow-sm hidden md:block"
            />
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {[
              "1. Crop Image Uploaded",
              "2. AI Diagnosis & Confidence",
              "3. Weather & Soil Check",
              "4. LP Resource Optimisation",
              "5. Smart Action Plan",
            ].map((step, i) => (
              <div
                key={step}
                className="bg-white rounded-2xl p-4 border border-[#c5dfc9] flex flex-col justify-between shadow-2xs"
              >
                <span className="text-xs font-extrabold text-[#174F35]">{step}</span>
                <span className="text-[11px] text-[#4D6354] mt-1.5">
                  {i === 0 && "Soybean leaf captured in field"}
                  {i === 1 && "Heat Stress vs Disease ranked"}
                  {i === 2 && "36°C heat & soil moisture checked"}
                  {i === 3 && "Water & budget re-balanced safely"}
                  {i === 4 && "Protect Soybean + Wheat fairly"}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6, 7, 8. WEATHER, KISAN SAATHI AI, COMMUNITY */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid md:grid-cols-3 gap-5">
        <div className="bg-white rounded-2xl p-6 border border-[#dce8de] shadow-xs">
          <CloudSun className="w-8 h-8 text-sky-600 mb-3" />
          <h3 className="font-extrabold text-base text-[#174F35]">Smart Weather Monitoring</h3>
          <p className="text-xs text-[#4D6354] mt-2 leading-relaxed">
            Real-time temperature, humidity, rainfall probability, and 5-day forecast linked directly to irrigation alerts and AgriBalance.
          </p>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-[#dce8de] shadow-xs">
          <Bot className="w-8 h-8 text-[#287A4B] mb-3" />
          <h3 className="font-extrabold text-base text-[#174F35]">Kisan Saathi AI & Voice</h3>
          <p className="text-xs text-[#4D6354] mt-2 leading-relaxed">
            Ask questions in Hindi, English, or Malwi by typing or speaking—powered by your latest scan, water, and budget context.
          </p>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-[#dce8de] shadow-xs">
          <Users className="w-8 h-8 text-[#E99A36] mb-3" />
          <h3 className="font-extrabold text-base text-[#174F35]">Farmer Community & Experts</h3>
          <p className="text-xs text-[#4D6354] mt-2 leading-relaxed">
            Share field experiences, get expert-verified diagnosis reviews, earn Green Points, and track AI predictions vs real harvest outcomes.
          </p>
        </div>
      </section>

      {/* 9. FARMER TESTIMONIALS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <h2 className="text-2xl font-extrabold text-[#174F35] text-center mb-6">
          Trusted by Progressive Farmers
        </h2>
        <div className="grid md:grid-cols-3 gap-5">
          {[
            {
              name: "Ramesh Patidar",
              loc: "Sanwer, Indore (MP)",
              quote: "Instead of flooding my entire Soybean field in heat, CropShield showed how to combine mulching with targeted irrigation while keeping my Wheat watered.",
            },
            {
              name: "Sunita Verma",
              loc: "Sonkatch, Dewas (MP)",
              quote: "The Scenario Simulator helped me plan my ₹28,000 budget before sowing when rainfall looked uncertain.",
            },
            {
              name: "Dr. Arvind Chouhan",
              loc: "KVK Agricultural Expert",
              quote: "Uncertainty flagging ensures farmers never treat an unclear photo as a confirmed diagnosis—we review edge cases directly on the Expert Desk.",
            },
          ].map((item) => (
            <div key={item.name} className="bg-white rounded-2xl p-6 border border-[#dce8de] shadow-2xs">
              <div className="flex items-center gap-1 text-[#E99A36] mb-3">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} className="w-4 h-4 fill-current" />
                ))}
              </div>
              <p className="text-xs text-[#395141] leading-relaxed italic">"{item.quote}"</p>
              <div className="mt-4 pt-3 border-t border-[#ebf2ec]">
                <p className="text-sm font-bold text-[#174F35]">{item.name}</p>
                <p className="text-[11px] text-[#55715E]">{item.loc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 10. FAQ + CONTACT US */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid lg:grid-cols-2 gap-8">
        <div>
          <h2 className="text-2xl font-extrabold text-[#174F35] mb-4">Frequently Asked Questions</h2>
          <div className="space-y-3">
            {faqs.map((f, idx) => (
              <div key={f.q} className="bg-white rounded-2xl border border-[#dce8de] overflow-hidden">
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between text-left text-sm font-bold text-[#174F35] cursor-pointer"
                >
                  <span>{f.q}</span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${openFaq === idx ? "rotate-180" : ""}`} />
                </button>
                {openFaq === idx && (
                  <div className="px-5 pb-4 text-xs text-[#4D6354] leading-relaxed border-t border-[#f0f5f1] pt-3">
                    {f.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-3xl p-6 sm:p-7 border border-[#dce8de] shadow-xs">
          <h2 className="text-2xl font-extrabold text-[#174F35] mb-2">Contact Us</h2>
          <p className="text-xs text-[#4D6354] mb-5">
            Need help onboarding your FPO, KVK centre, or testing CropShield? Send us a message.
          </p>
          {contactSent && (
            <div className="mb-4 p-3 rounded-xl bg-[#E8F3EA] border border-[#b4d6bc] text-xs font-bold text-[#174F35]">
              Thank you! Your inquiry has been recorded. Our agricultural support team will reach out shortly.
            </div>
          )}
          <form onSubmit={handleContactSubmit} className="space-y-3.5">
            <input
              type="text"
              placeholder="Your Name"
              required
              value={contactForm.name}
              onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#cfe0d2] text-sm focus:outline-none focus:border-[#287A4B]"
            />
            <input
              type="text"
              placeholder="Mobile Number / Email"
              value={contactForm.phone}
              onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#cfe0d2] text-sm focus:outline-none focus:border-[#287A4B]"
            />
            <textarea
              rows={3}
              placeholder="How can we help your farm?"
              required
              value={contactForm.message}
              onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#cfe0d2] text-sm focus:outline-none focus:border-[#287A4B]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-2 bg-[#174F35] hover:bg-[#287A4B] text-white font-bold px-5 py-2.5 rounded-xl text-xs cursor-pointer transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send Message</span>
            </button>
          </form>
        </div>
      </section>

      {/* 11. FOOTER */}
      <footer className="bg-[#174F35] text-[#DCEEE0] mt-8 border-t border-[#113C28]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-8 text-xs">
          <div>
            <h4 className="text-white font-extrabold text-base mb-2">CropShield</h4>
            <p className="text-[#BFE0C7] leading-relaxed">
              Protect Your Crops. Optimise Your Resources. Empower Your Farming.
            </p>
          </div>
          <div>
            <h5 className="text-white font-bold mb-2">Core Modules</h5>
            <ul className="space-y-1.5">
              <li><button onClick={() => onNavigate("cropsense")} className="hover:underline cursor-pointer">CropSense AI Scanner</button></li>
              <li><button onClick={() => onNavigate("agribalance")} className="hover:underline cursor-pointer">AgriBalance LP Optimiser</button></li>
              <li><button onClick={() => onNavigate("assistant")} className="hover:underline cursor-pointer">Kisan Saathi AI & Voice</button></li>
              <li><button onClick={() => onNavigate("weather")} className="hover:underline cursor-pointer">Weather Monitoring</button></li>
            </ul>
          </div>
          <div>
            <h5 className="text-white font-bold mb-2">Community & Portals</h5>
            <ul className="space-y-1.5">
              <li><button onClick={() => onNavigate("community")} className="hover:underline cursor-pointer">Farmer Community</button></li>
              <li><button onClick={() => onNavigate("about")} className="hover:underline cursor-pointer">About CropShield</button></li>
              <li><button onClick={() => onNavigate("login")} className="hover:underline cursor-pointer">Farmer / Expert / Admin Login</button></li>
            </ul>
          </div>
          <div className="space-y-1.5">
            <h5 className="text-white font-bold mb-2">Helpline & Connect</h5>
            <p className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-[#E99A36]" /> Kisan Helpline: 1800-180-1551</p>
            <p className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-[#E99A36]" /> support@cropshield.in</p>
            <p className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-[#E99A36]" /> Indore & Bhopal, Madhya Pradesh</p>
          </div>
        </div>
        <div className="bg-[#113C28] text-center py-3 text-[11px] text-[#A8D2B5]">
          © 2026 CropShield Agricultural Decision-Support Platform. Built for Smart Indian Farming.
        </div>
      </footer>
    </div>
  );
};
