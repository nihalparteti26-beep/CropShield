import React, { useEffect, useState } from "react";
import { Star, CheckCircle2 } from "lucide-react";
import { apiFetch } from "../utils/api";
import { AuthUser } from "../types";

interface ReviewsPageProps {
  user: AuthUser | null;
  onNavigate: (page: string) => void;
}

export const ReviewsPage: React.FC<ReviewsPageProps> = ({ user, onNavigate }) => {
  const [reviews, setReviews] = useState<any[]>([]);
  const [targetType, setTargetType] = useState("cropsense");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [aiCorrect, setAiCorrect] = useState<boolean>(true);
  const [followedRec, setFollowedRec] = useState<boolean>(true);
  const [actualOutcome, setActualOutcome] = useState("");
  const [msg, setMsg] = useState("");

  const loadReviews = () => {
    apiFetch<{ reviews: any[] }>("/api/community/reviews").then((r) => setReviews(r.reviews || []));
  };

  useEffect(() => {
    loadReviews();
  }, []);

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNavigate("login");
      return;
    }
    const res = await apiFetch<{ reward: any }>("/api/community/reviews", {
      method: "POST",
      body: JSON.stringify({
        target_type: targetType,
        rating,
        comment,
        ai_prediction_correct: aiCorrect,
        followed_recommendation: followedRec,
        actual_outcome: actualOutcome,
      }),
    });
    setComment("");
    setActualOutcome("");
    setMsg(`Thank you! Review & outcome recorded (+${res.reward?.points_awarded || 20} Green Points).`);
    loadReviews();
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6 animate-fadeIn">
      <div>
        <h1 className="text-2xl font-extrabold text-[#174F35] flex items-center gap-2">
          <Star className="w-6 h-6 text-[#E99A36] fill-current" />
          <span>Platform Reviews & AI Prediction vs Actual Outcome</span>
        </h1>
        <p className="text-xs text-[#55715E] mt-1">
          Rate CropSense AI, AgriBalance, Kisan Saathi, and record real field outcomes to improve model trust.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={submitReview} className="lg:col-span-5 bg-white rounded-2xl p-5 border border-[#dce8de] space-y-3 shadow-2xs">
          <h2 className="font-extrabold text-base text-[#174F35]">Submit Rating & Outcome Feedback</h2>
          {msg && <div className="p-2.5 rounded-xl bg-[#E8F3EA] text-xs font-bold text-[#174F35]">{msg}</div>}

          <div className="text-xs">
            <label className="font-bold block mb-1">Feature to Rate</label>
            <select
              value={targetType}
              onChange={(e) => setTargetType(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] bg-white"
            >
              <option value="cropsense">CropSense Diagnosis</option>
              <option value="agribalance">AgriBalance Recommendations</option>
              <option value="chatbot">Kisan Saathi Chatbot Usefulness</option>
              <option value="platform">Overall Platform Experience</option>
            </select>
          </div>

          <div className="text-xs">
            <label className="font-bold block mb-1">Star Rating</label>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setRating(s)}
                  className="cursor-pointer"
                >
                  <Star className={`w-6 h-6 ${s <= rating ? "text-[#E99A36] fill-current" : "text-gray-300"}`} />
                </button>
              ))}
            </div>
          </div>

          <div className="text-xs space-y-2 pt-1">
            <label className="flex items-center gap-2 font-semibold">
              <input type="checkbox" checked={aiCorrect} onChange={(e) => setAiCorrect(e.target.checked)} className="accent-[#174F35]" />
              <span>Was the AI prediction / calculation accurate?</span>
            </label>
            <label className="flex items-center gap-2 font-semibold">
              <input type="checkbox" checked={followedRec} onChange={(e) => setFollowedRec(e.target.checked)} className="accent-[#174F35]" />
              <span>Did you follow the CropShield recommendation?</span>
            </label>
          </div>

          <div className="text-xs">
            <label className="font-bold block mb-1">Actual Field Result</label>
            <input
              value={actualOutcome}
              onChange={(e) => setActualOutcome(e.target.value)}
              placeholder="e.g., Crop recovered after 5 days of mulching"
              className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
            />
          </div>

          <div className="text-xs">
            <label className="font-bold block mb-1">Written Review</label>
            <textarea
              rows={3}
              required
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share your experience..."
              className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
            />
          </div>

          <button type="submit" className="w-full bg-[#174F35] text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer">
            Submit Review & Outcome
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {reviews.map((r) => (
            <div key={r.id} className="bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <span className="font-extrabold text-sm text-[#174F35]">{r.author_name}</span>
                  <span className="text-[11px] text-[#55715E] ml-2">{r.author_location}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase bg-[#E8F3EA] text-[#174F35] px-2 py-0.5 rounded-full">
                    {r.target_type}
                  </span>
                  {r.expert_verified && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3" /> Expert-Verified Outcome
                    </span>
                  )}
                </div>
              </div>
              <div className="flex gap-0.5 text-[#E99A36]">
                {Array.from({ length: r.rating }).map((_, idx) => (
                  <Star key={idx} className="w-4 h-4 fill-current" />
                ))}
              </div>
              <p className="text-xs text-[#243329]">{r.comment}</p>
              {r.actual_outcome && (
                <p className="text-[11px] bg-[#F7FAF7] p-2.5 rounded-xl border border-[#e3eee5] text-[#355A43]">
                  <strong>Actual Outcome:</strong> {r.actual_outcome} (AI Accurate:{" "}
                  {r.ai_prediction_correct ? "Yes" : "No"})
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
