import React, { useEffect, useState } from "react";
import { Bell, Check } from "lucide-react";
import { apiFetch } from "../utils/api";

export const NotificationsPage: React.FC<{ onUpdated?: () => void }> = ({ onUpdated }) => {
  const [items, setItems] = useState<any[]>([]);

  const load = () => {
    apiFetch<{ notifications: any[] }>("/api/farm/notifications").then((res) => setItems(res.notifications || []));
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id: number) => {
    await apiFetch(`/api/farm/notifications/${id}/read`, { method: "POST" });
    load();
    onUpdated?.();
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-4 animate-fadeIn">
      <h1 className="text-2xl font-extrabold text-[#174F35] flex items-center gap-2">
        <Bell className="w-6 h-6 text-[#287A4B]" />
        <span>Notifications & Alerts</span>
      </h1>
      {items.length === 0 ? (
        <div className="bg-white rounded-2xl p-6 border border-[#dce8de] text-xs text-[#55715E]">
          No notifications yet.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl p-4 border flex items-start justify-between gap-3 ${
                n.is_read ? "bg-white border-[#dce8de]" : "bg-[#FFF8EE] border-[#f2cfa0]"
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-sm text-[#174F35]">{n.title}</span>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#E8F3EA] text-[#174F35]">
                    {n.category}
                  </span>
                </div>
                <p className="text-xs text-[#395141] mt-1">{n.message}</p>
                <p className="text-[10px] text-[#55715E] mt-1">{new Date(n.created_at).toLocaleString()}</p>
              </div>
              {!n.is_read && (
                <button
                  onClick={() => markRead(n.id)}
                  className="inline-flex items-center gap-1 bg-[#174F35] text-white font-bold px-3 py-1.5 rounded-xl text-xs cursor-pointer shrink-0"
                >
                  <Check className="w-3.5 h-3.5" /> Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
