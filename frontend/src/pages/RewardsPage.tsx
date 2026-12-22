import React, { useEffect, useState } from "react";
import { Award, Trophy, CheckCircle2, Sparkles, HelpCircle } from "lucide-react";
import { apiFetch } from "../utils/api";

export const RewardsPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [quizFeedback, setQuizFeedback] = useState<Record<string, any>>({});

  const loadOverview = () => {
    apiFetch("/api/rewards/overview").then(setData);
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const answerQuiz = async (quizId: string, selectedIndex: number) => {
    const res = await apiFetch("/api/rewards/quiz", {
      method: "POST",
      body: JSON.stringify({ quiz_id: quizId, selected_index: selectedIndex }),
    });
    setQuizFeedback((prev) => ({ ...prev, [quizId]: res }));
    loadOverview();
  };

  if (!data) return <div className="p-6 text-sm text-[#55715E]">Loading rewards & badges...</div>;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#174F35] to-[#287A4B] text-white rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4 shadow-md">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <Award className="w-7 h-7 text-[#E99A36]" />
            <span>Rewards, Badges & Smart Farming Quizzes</span>
          </h1>
          <p className="text-xs text-[#DCEEE0] mt-1">
            Earn Green Points for regular crop monitoring, water-saving plans, and learning quizzes.
          </p>
        </div>
        <div className="bg-[#123D29] border border-[#3FA36A] px-5 py-3 rounded-2xl text-center">
          <p className="text-[11px] text-[#BFE0C7] uppercase font-bold">Total Green Points</p>
          <p className="text-3xl font-extrabold text-[#E99A36]">🌱 {data.green_points}</p>
        </div>
      </div>

      {/* 6 Achievement Badges */}
      <div className="bg-white rounded-2xl p-5 border border-[#dce8de]">
        <h2 className="font-extrabold text-base text-[#174F35] mb-3">Achievement Badges</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {data.badges.map((b: any) => (
            <div
              key={b.code}
              className={`p-4 rounded-2xl border transition-all ${
                b.unlocked
                  ? "bg-[#E8F3EA] border-[#287A4B] shadow-2xs"
                  : "bg-[#F7FAF7] border-[#dce8de] opacity-65"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-sm text-[#174F35]">{b.name}</span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    b.unlocked ? "bg-[#174F35] text-white" : "bg-gray-200 text-gray-700"
                  }`}
                >
                  {b.unlocked ? "Unlocked ✓" : "Locked"}
                </span>
              </div>
              <p className="text-xs text-[#4D6354] mt-1.5">{b.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Challenges & Quizzes */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl p-5 border border-[#dce8de] space-y-3">
          <h2 className="font-extrabold text-base text-[#174F35] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#E99A36]" /> Daily & Weekly Challenges
          </h2>
          {data.challenges.map((ch: any) => (
            <div key={ch.id} className="p-3.5 rounded-xl bg-[#F7FAF7] border border-[#e3eee5] flex items-center justify-between gap-2 text-xs">
              <div>
                <span className="text-[10px] font-bold text-[#287A4B] uppercase">{ch.type}</span>
                <p className="font-bold text-[#174F35]">{ch.title}</p>
              </div>
              <span className={`font-extrabold px-2.5 py-1 rounded-full ${ch.completed ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"}`}>
                {ch.completed ? "Done ✓" : `+${ch.points} pts`}
              </span>
            </div>
          ))}

          <h2 className="font-extrabold text-base text-[#174F35] pt-3 flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#E99A36]" /> Village & Regional Leaderboard
          </h2>
          <div className="space-y-1.5">
            {data.leaderboard.map((row: any) => (
              <div
                key={row.rank}
                className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs ${
                  row.is_me ? "bg-[#E8F3EA] border border-[#287A4B] font-bold" : "bg-[#F7FAF7]"
                }`}
              >
                <span>
                  #{row.rank} {row.name} <span className="text-[#55715E]">({row.location})</span>
                </span>
                <span className="font-extrabold text-[#174F35]">{row.points} pts</span>
              </div>
            ))}
          </div>
        </div>

        {/* Educational Quizzes */}
        <div className="bg-white rounded-2xl p-5 border border-[#dce8de] space-y-4">
          <h2 className="font-extrabold text-base text-[#174F35] flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#287A4B]" /> Educational Smart Farming Quizzes
          </h2>
          {data.quizzes.map((q: any) => {
            const fb = quizFeedback[q.id];
            return (
              <div key={q.id} className="p-4 rounded-2xl bg-[#F7FAF7] border border-[#e3eee5] space-y-2 text-xs">
                <p className="font-bold text-[#174F35]">{q.question}</p>
                <div className="space-y-1.5">
                  {q.options.map((opt: string, idx: number) => (
                    <button
                      key={idx}
                      onClick={() => answerQuiz(q.id, idx)}
                      className="w-full text-left px-3 py-2 rounded-xl bg-white hover:bg-[#E8F3EA] border border-[#cfe0d2] font-medium cursor-pointer transition-colors"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                {fb && (
                  <div className={`p-2.5 rounded-xl font-semibold ${fb.is_correct ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"}`}>
                    <p>{fb.is_correct ? "Correct! 🎉" : "Not quite — here is why:"} {fb.explanation}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Reward History */}
      <div className="bg-white rounded-2xl p-5 border border-[#dce8de]">
        <h2 className="font-extrabold text-base text-[#174F35] mb-3">Reward Points History</h2>
        <div className="space-y-2 text-xs">
          {data.reward_history.map((r: any) => (
            <div key={r.id} className="flex items-center justify-between p-2.5 rounded-xl bg-[#F7FAF7] border border-[#e3eee5]">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#287A4B]" />
                <span>{r.description}</span>
              </span>
              <span className="font-extrabold text-[#174F35]">+{r.points} pts</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
