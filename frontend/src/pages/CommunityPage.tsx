import React, { useEffect, useState } from "react";
import { Users, Heart, MessageCircle, Plus, CheckCircle2, Send, Image as ImageIcon } from "lucide-react";
import { apiFetch, apiAssetUrl } from "../utils/api";
import { AuthUser } from "../types";

interface CommunityPageProps {
  user: AuthUser | null;
  onNavigate: (page: string) => void;
}

export const CommunityPage: React.FC<CommunityPageProps> = ({ user, onNavigate }) => {
  const [posts, setPosts] = useState<any[]>([]);
  const [category, setCategory] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [cropName, setCropName] = useState("Wheat");
  const [postCat, setPostCat] = useState("Experience");
  const [image, setImage] = useState<File | null>(null);
  const [commentText, setCommentText] = useState<Record<number, string>>({});

  const loadPosts = async () => {
    const qs = category !== "All" ? `?category=${encodeURIComponent(category)}` : "";
    const res = await apiFetch<{ posts: any[] }>(`/api/community/posts${qs}`);
    setPosts(res.posts || []);
  };

  useEffect(() => {
    loadPosts();
  }, [category]);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNavigate("login");
      return;
    }
    const fd = new FormData();
    fd.append("title", title);
    fd.append("content", content);
    fd.append("crop_name", cropName);
    fd.append("category", postCat);
    if (image) fd.append("image", image);

    await apiFetch("/api/community/posts", { method: "POST", body: fd });
    setTitle("");
    setContent("");
    setImage(null);
    setShowForm(false);
    loadPosts();
  };

  const toggleLike = async (postId: number) => {
    if (!user) {
      onNavigate("login");
      return;
    }
    await apiFetch(`/api/community/posts/${postId}/like`, { method: "POST" });
    loadPosts();
  };

  const submitComment = async (postId: number) => {
    if (!user) {
      onNavigate("login");
      return;
    }
    const text = commentText[postId];
    if (!text?.trim()) return;
    await apiFetch(`/api/community/posts/${postId}/comments`, {
      method: "POST",
      body: JSON.stringify({ content: text }),
    });
    setCommentText({ ...commentText, [postId]: "" });
    loadPosts();
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-5 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#174F35] flex items-center gap-2">
            <Users className="w-6 h-6 text-[#287A4B]" />
            <span>Farmer Community & Expert Q&A</span>
          </h1>
          <p className="text-xs text-[#55715E] mt-1">
            Share crop experiences, upload field photos, ask questions, and receive verified expert responses.
          </p>
        </div>

        <button
          onClick={() => (user ? setShowForm((v) => !v) : onNavigate("login"))}
          className="inline-flex items-center gap-1.5 bg-[#174F35] text-white font-bold px-4 py-2 rounded-xl text-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Create Post
        </button>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-2">
        {["All", "Experience", "Question", "Water Saving", "Crop Health"].map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
              category === cat
                ? "bg-[#174F35] text-white border-[#174F35]"
                : "bg-white text-[#355A43] border-[#cfe0d2]"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Create Post Form */}
      {showForm && (
        <form onSubmit={handleCreatePost} className="bg-white rounded-2xl p-5 border border-[#cfe0d2] space-y-3 shadow-xs">
          <h2 className="font-extrabold text-sm text-[#174F35]">Share with Fellow Farmers</h2>
          <input
            required
            placeholder="Post Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] text-xs"
          />
          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <select value={cropName} onChange={(e) => setCropName(e.target.value)} className="px-3 py-2 rounded-xl border border-[#cfe0d2] bg-white">
              <option>Wheat</option>
              <option>Soybean</option>
              <option>Rice</option>
              <option>Maize</option>
              <option>General</option>
            </select>
            <select value={postCat} onChange={(e) => setPostCat(e.target.value)} className="px-3 py-2 rounded-xl border border-[#cfe0d2] bg-white">
              <option>Experience</option>
              <option>Question</option>
              <option>Water Saving</option>
              <option>Crop Health</option>
            </select>
          </div>
          <textarea
            required
            rows={3}
            placeholder="Describe your question or field experience..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] text-xs"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#174F35] cursor-pointer">
              <ImageIcon className="w-4 h-4" />
              <span>{image ? image.name : "Attach Crop Photo (Optional)"}</span>
              <input type="file" accept="image/*" onChange={(e) => setImage(e.target.files?.[0] || null)} className="hidden" />
            </label>
            <button type="submit" className="bg-[#174F35] text-white font-bold px-4 py-2 rounded-xl text-xs cursor-pointer">
              Publish Post (+15 pts)
            </button>
          </div>
        </form>
      )}

      {/* Posts Feed */}
      <div className="space-y-4">
        {posts.map((p) => (
          <div key={p.id} className="bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-extrabold text-sm text-[#174F35]">{p.author_name}</span>
                  <span className="text-[11px] text-[#55715E]">{p.author_location}</span>
                  <span className="text-[10px] font-bold bg-[#E8F3EA] text-[#174F35] px-2 py-0.5 rounded-full">
                    {p.crop_name} • {p.category}
                  </span>
                </div>
              </div>
              {p.is_expert_answered && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
                  <CheckCircle2 className="w-3 h-3" /> Expert Answered
                </span>
              )}
            </div>

            <h3 className="font-bold text-base text-[#174F35]">{p.title}</h3>
            <p className="text-xs text-[#395141] leading-relaxed">{p.content}</p>
            {p.image_path && (
              <img src={apiAssetUrl(p.image_path)} alt={p.title} className="max-h-60 rounded-xl border border-[#dce8de] object-cover" />
            )}

            <div className="flex items-center gap-4 pt-2 border-t border-[#edf4ee] text-xs">
              <button
                onClick={() => toggleLike(p.id)}
                className={`inline-flex items-center gap-1 font-bold cursor-pointer ${
                  p.liked_by_me ? "text-rose-600" : "text-[#55715E]"
                }`}
              >
                <Heart className={`w-4 h-4 ${p.liked_by_me ? "fill-current" : ""}`} />
                <span>{p.likes_count}</span>
              </button>
              <span className="inline-flex items-center gap-1 text-[#55715E] font-semibold">
                <MessageCircle className="w-4 h-4" />
                <span>{p.comments?.length || 0} Comments</span>
              </span>
            </div>

            {/* Comments */}
            {p.comments && p.comments.length > 0 && (
              <div className="space-y-2 pt-2">
                {p.comments.map((c: any) => (
                  <div
                    key={c.id}
                    className={`p-3 rounded-xl text-xs ${
                      c.is_expert_reply
                        ? "bg-[#E8F3EA] border border-[#96c4a1]"
                        : "bg-[#F7FAF7] border border-[#e3eee5]"
                    }`}
                  >
                    <p className="font-bold text-[#174F35]">
                      {c.author_name}
                      {c.is_expert_reply && (
                        <span className="ml-2 text-[10px] bg-[#174F35] text-white px-1.5 py-0.5 rounded">
                          Verified Expert
                        </span>
                      )}
                    </p>
                    <p className="text-[#243329] mt-1">{c.content}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <input
                value={commentText[p.id] || ""}
                onChange={(e) => setCommentText({ ...commentText, [p.id]: e.target.value })}
                placeholder="Write a helpful reply..."
                className="flex-1 px-3 py-1.5 rounded-xl border border-[#cfe0d2] text-xs"
              />
              <button
                onClick={() => submitComment(p.id)}
                className="bg-[#287A4B] text-white font-bold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1 cursor-pointer"
              >
                <Send className="w-3 h-3" /> Reply
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
