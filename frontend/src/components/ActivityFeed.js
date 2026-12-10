import React from "react";
import { REASON_LABELS, timeAgo } from "../utils/format";
import { IconArrows } from "./Icons";

export default function ActivityFeed({ movements }) {
  return (
    <div className="card activity-card">
      <div className="card-head">
        <h2>Recent activity</h2>
        <span className="tag">Last {movements.length}</span>
      </div>

      {movements.length === 0 ? (
        <div className="activity-empty">
          <span className="empty-icon">
            <IconArrows />
          </span>
          Stock movements will appear here.
        </div>
      ) : (
        <ul className="activity-list">
          {movements.map((m) => (
            <li key={m.id} className="activity-item">
              <span className={`activity-change ${m.change < 0 ? "is-out" : "is-in"}`}>
                {m.change > 0 ? "+" : "−"}
                {Math.abs(m.change)}
              </span>
              <div className="activity-body">
                <span className="activity-title">{m.product_name}</span>
                <span className="activity-meta">
                  {REASON_LABELS[m.reason] || m.reason}
                  {m.note && <> · {m.note}</>}
                </span>
              </div>
              <time className="activity-time" dateTime={m.created_at}>
                {timeAgo(m.created_at)}
              </time>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
