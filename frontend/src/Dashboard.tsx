
import { useMemo, useState } from "react";

type BoardObject = {
  id?: string | number;
  type?: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  text?: string;
  color?: string;
  from?: string;
  to?: string;
};

type Board = {
  boardId: string;
  name: string;
  updatedAt?: string;
  objects?: BoardObject[];
};

type DashboardProps = {
  boards: Board[];
  onCreate: () => void;
  onOpen: (boardId: string) => void;
  onRename: (boardId: string, name: string) => Promise<void> | void;
  onDelete: (boardId: string) => Promise<void> | void;
};

const templates = [
  { name: "Brainstorming", description: "Collect and organize creative ideas", icon: "✦", color: "#eee7ff", accent: "#8059e9" },
  { name: "Flowchart", description: "Visualize processes and workflows", icon: "◇", color: "#e1f5ff", accent: "#3698db" },
  { name: "Mind Map", description: "Connect thoughts and concepts", icon: "◎", color: "#ffe9ed", accent: "#e76b89" },
  { name: "Project Planning", description: "Plan milestones and activities", icon: "▦", color: "#e5f8eb", accent: "#39a875" }
];

const themes = [
  "linear-gradient(135deg,#e9e1ff,#cbbaff)",
  "linear-gradient(135deg,#dff5ff,#c1e5ff)",
  "linear-gradient(135deg,#ffeadf,#ffd4bd)",
  "linear-gradient(135deg,#ddf5e9,#bcebd6)"
];

function formatDate(value?: string) {
  if (!value) return "Recently updated";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently updated";
  return `Updated ${date.toLocaleDateString()}`;
}

function BoardThumbnail({ objects, theme }: { objects: BoardObject[]; theme: string }) {
  const validObjects = objects.filter(
    item => typeof item.x === "number" && typeof item.y === "number"
  );

  const minX = validObjects.length ? Math.min(...validObjects.map(item => item.x ?? 0)) : 0;
  const minY = validObjects.length ? Math.min(...validObjects.map(item => item.y ?? 0)) : 0;
  const maxX = validObjects.length ? Math.max(...validObjects.map(item => (item.x ?? 0) + (item.w ?? 100))) : 400;
  const maxY = validObjects.length ? Math.max(...validObjects.map(item => (item.y ?? 0) + (item.h ?? 100))) : 300;

  const rangeX = Math.max(1, maxX - minX);
  const rangeY = Math.max(1, maxY - minY);

  return (
    <div className="pd-preview" style={{ background: theme }}>
      <div className="pd-preview-grid" />

      {objects.length === 0 ? (
        <div className="pd-empty-preview">
          <span>✦</span>
          <strong>Blank canvas</strong>
          <small>Start creating your ideas</small>
        </div>
      ) : (
        <div className="pd-thumbnail-canvas">
          {objects.map((obj, index) => {
            const x = obj.x ?? 0;
            const y = obj.y ?? 0;
            const w = obj.w ?? 100;
            const h = obj.h ?? 100;

            const left = 5 + ((x - minX) / rangeX) * 85;
            const top = 8 + ((y - minY) / rangeY) * 75;
            const width = Math.max(5, Math.min(38, (w / rangeX) * 85));
            const height = Math.max(7, Math.min(55, (h / rangeY) * 75));
            const type = (obj.type ?? "note").toLowerCase();

            if (type === "line") {
              return (
                <div
                  key={obj.id ?? index}
                  className="pd-thumbnail-line"
                  style={{
                    left: `${Math.min(94, left)}%`,
                    top: `${Math.min(90, top)}%`,
                    width: `${Math.min(35, width)}%`
                  }}
                />
              );
            }

            return (
              <div
                key={obj.id ?? index}
                className={`pd-thumbnail-object pd-${type}`}
                style={{
                  left: `${Math.min(94, left)}%`,
                  top: `${Math.min(88, top)}%`,
                  width: `${width}%`,
                  height: `${height}%`,
                  background: obj.color || "#FFE58F"
                }}
              >
                {type === "note" && obj.text && (
                  <span>{obj.text.slice(0, 45)}</span>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="pd-preview-logo">miro.</div>
      <div className="pd-preview-count">{objects.length} objects</div>
    </div>
  );
}

export default function Dashboard({
  boards,
  onCreate,
  onOpen,
  onRename,
  onDelete
}: DashboardProps) {
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("All boards");
  const [activeNav, setActiveNav] = useState("Overview");

  const [starredIds, setStarredIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("miro-starred-boards") || "[]");
    } catch {
      return [];
    }
  });

  const toggleStar = (boardId: string) => {
    setStarredIds(prev => {
      const updated = prev.includes(boardId)
        ? prev.filter(id => id !== boardId)
        : [...prev, boardId];

      localStorage.setItem("miro-starred-boards", JSON.stringify(updated));
      return updated;
    });
  };

  const filteredBoards = useMemo(() => {
    const query = search.trim().toLowerCase();

    let result = boards.filter(board =>
      board.name.toLowerCase().includes(query)
    );

    if (activeNav === "Starred") {
      result = result.filter(board => starredIds.includes(board.boardId));
    }

    if (activeFilter === "Recent" || activeNav === "Recent") {
      result = [...result].sort(
        (a, b) =>
          new Date(b.updatedAt ?? 0).getTime() -
          new Date(a.updatedAt ?? 0).getTime()
      );
    }

    return result;
  }, [boards, search, activeFilter, activeNav, starredIds]);

  const totalObjects = boards.reduce(
    (total, board) => total + (board.objects?.length ?? 0),
    0
  );

  const handleRename = (board: Board) => {
    const name = window.prompt("Enter new board name:", board.name);
    if (!name?.trim() || name.trim() === board.name) return;
    void onRename(board.boardId, name.trim());
  };

  const handleDelete = (board: Board) => {
    if (board.boardId === "default") {
      alert("The default board cannot be deleted.");
      return;
    }

    if (!window.confirm(`Delete "${board.name}"?`)) return;
    void onDelete(board.boardId);
  };

  return (
    <div className="premium-dashboard">
      <style>{`
        * { box-sizing: border-box; }

        .premium-dashboard {
          min-height: 100vh;
          display: flex;
          background: radial-gradient(circle at 82% 5%,rgba(211,196,255,.24),transparent 25%),#f8f7fc;
          color: #27243a;
          font-family: Inter, Arial, sans-serif;
        }

        .pd-sidebar {
          width: 245px;
          min-height: 100vh;
          background: white;
          border-right: 1px solid #eeebf4;
          padding: 28px 17px;
          display: flex;
          flex-direction: column;
          flex-shrink: 0;
          position: relative;
          box-shadow: 8px 0 30px rgba(45,31,75,.025);
        }

        .pd-logo {
          padding: 0 12px;
          font-size: 34px;
          letter-spacing: -3px;
          font-weight: 950;
          display: inline-flex;
          width: fit-content;
          background: linear-gradient(100deg,#6844dc,#b17cff);
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: pdLogoGlow 4s ease-in-out infinite;
        }

        .pd-workspace {
          display: flex;
          align-items: center;
          gap: 11px;
          padding: 18px 12px;
          margin-top: 22px;
          background: #f7f4ff;
          border: 1px solid #eee9ff;
          border-radius: 12px;
          transition: transform .25s,box-shadow .25s;
        }

        .pd-workspace:hover {
          transform: translateY(-2px);
          box-shadow: 0 9px 22px rgba(118,88,235,.10);
        }

        .pd-workspace-icon {
          width: 38px;
          height: 38px;
          display: grid;
          place-items: center;
          color: white;
          font-weight: 800;
          background: linear-gradient(135deg,#7658eb,#b08aff);
          border-radius: 10px;
        }

        .pd-workspace-name { font-size: 12px; font-weight: 800; }
        .pd-workspace-sub { font-size: 10px; color: #9691a6; margin-top: 4px; }

        .pd-nav-label {
          padding: 28px 12px 10px;
          color: #aaa5b7;
          font-size: 10px;
          font-weight: 850;
          letter-spacing: 1.5px;
        }

        .pd-nav-item {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 13px;
          padding: 12px;
          margin: 3px 0;
          border: none;
          border-radius: 9px;
          background: transparent;
          color: #777287;
          text-align: left;
          font-size: 13px;
          font-weight: 650;
          cursor: pointer;
          transition: .2s;
          position: relative;
          overflow: hidden;
        }

        .pd-nav-item:hover,
        .pd-nav-item.active {
          color: #7658eb;
          background: #f0ebff;
        }

        .pd-nav-item.active { font-weight: 800; }

        .pd-nav-item.active::before {
          content: "";
          position: absolute;
          left: 0;
          top: 25%;
          bottom: 25%;
          width: 3px;
          border-radius: 0 5px 5px 0;
          background: #7658eb;
        }

        .pd-nav-icon { width: 19px; text-align: center; font-size: 17px; }

        .pd-sidebar-bottom {
          margin-top: auto;
          padding: 15px 12px;
          border-radius: 13px;
          background: linear-gradient(140deg,#f1ebff,#f9f6ff);
        }

        .pd-sidebar-bottom strong { font-size: 12px; }
        .pd-sidebar-bottom p { color: #89839d; font-size: 11px; line-height: 1.5; }

        .pd-sidebar-bottom button {
          width: 100%;
          padding: 9px;
          border: 0;
          border-radius: 8px;
          background: #7658eb;
          color: white;
          font-size: 11px;
          font-weight: 750;
          cursor: pointer;
        }

        .pd-content {
          flex: 1;
          min-width: 0;
          padding: 0 38px 55px;
          overflow: auto;
          background-image: radial-gradient(rgba(120,99,165,.10) .7px,transparent .7px);
          background-size: 23px 23px;
          background-position: 8px 8px;
        }

        .pd-topbar {
          min-height: 78px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid #ece9f2;
          background: rgba(248,247,252,.82);
          backdrop-filter: blur(12px);
        }

        .pd-breadcrumb { color: #918ca0; font-size: 12px; }
        .pd-top-actions { display: flex; align-items: center; gap: 12px; }

        .pd-top-avatar {
          width: 37px;
          height: 37px;
          display: grid;
          place-items: center;
          border-radius: 50%;
          color: white;
          font-weight: 800;
          background: linear-gradient(135deg,#7658eb,#bd8bff);
          box-shadow: 0 5px 14px rgba(118,88,235,.25);
        }

        .pd-notification {
          width: 37px;
          height: 37px;
          border: 1px solid #eae7f1;
          border-radius: 50%;
          background: white;
          color: #777187;
          cursor: pointer;
          transition: .2s;
        }

        .pd-notification:hover {
          color: #7658eb;
          border-color: #cfc2ff;
          transform: translateY(-2px);
        }

        .pd-welcome {
          position: relative;
          isolation: isolate;
          overflow: hidden;
          margin-top: 34px;
          min-height: 220px;
          padding: 32px 35px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          border-radius: 20px;
          color: white;
          background: linear-gradient(112deg,#5335c5 0%,#7955e7 48%,#b47bfa 100%);
          box-shadow: 0 18px 42px rgba(105,73,208,.23);
        }

        .pd-welcome::before,
        .pd-welcome::after {
          content: "";
          position: absolute;
          z-index: -1;
          pointer-events: none;
          border: 1px solid rgba(255,255,255,.22);
          border-radius: 50%;
        }

        .pd-welcome::before {
          width: 310px;
          height: 310px;
          right: 9%;
          top: -190px;
          box-shadow: 0 0 0 28px rgba(255,255,255,.045),0 0 0 58px rgba(255,255,255,.035);
          animation: pdOrbit 16s linear infinite;
        }

        .pd-welcome::after {
          width: 170px;
          height: 170px;
          right: 24%;
          bottom: -125px;
          background: rgba(255,255,255,.08);
          box-shadow: 0 0 55px rgba(255,255,255,.14);
          animation: pdFloat 6s ease-in-out infinite;
        }

        .pd-welcome > div,
        .pd-welcome-button { position: relative; z-index: 1; }

        .pd-welcome-label {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 7px 10px;
          border: 1px solid rgba(255,255,255,.22);
          border-radius: 30px;
          background: rgba(255,255,255,.12);
          backdrop-filter: blur(8px);
          font-size: 10px;
          letter-spacing: 2px;
          font-weight: 850;
          margin-bottom: 12px;
        }

        .pd-welcome h1 {
          margin: 0;
          font-size: clamp(26px,3vw,37px);
          letter-spacing: -1.5px;
          font-weight: 850;
          text-shadow: 0 3px 18px rgba(35,18,91,.15);
        }

        .pd-welcome p { margin: 10px 0 0; font-size: 13px; opacity: .85; }

        .pd-welcome-button {
          padding: 13px 19px;
          border: 0;
          border-radius: 10px;
          background: white;
          color: #7658eb;
          font-size: 12px;
          font-weight: 850;
          cursor: pointer;
          box-shadow: 0 8px 20px rgba(40,20,100,.18);
          transition: transform .22s,box-shadow .22s;
        }

        .pd-welcome-button:hover {
          transform: translateY(-3px) scale(1.025);
          box-shadow: 0 13px 26px rgba(40,20,100,.25);
        }

        .pd-stats {
          display: grid;
          grid-template-columns: repeat(4,minmax(0,1fr));
          gap: 15px;
          margin-top: 24px;
        }

        .pd-stat {
          min-width: 0;
          padding: 19px;
          border: 1px solid #eeebf4;
          border-radius: 14px;
          background: white;
          box-shadow: 0 4px 14px #32204b05;
          position: relative;
          overflow: hidden;
          transition: transform .25s,box-shadow .25s,border-color .25s;
        }

        .pd-stat::after {
          content: "";
          position: absolute;
          width: 90px;
          height: 90px;
          right: -42px;
          bottom: -48px;
          border-radius: 50%;
          background: rgba(118,88,235,.055);
          transition: transform .3s;
        }

        .pd-stat:hover {
          transform: translateY(-4px);
          border-color: #d9d0f8;
          box-shadow: 0 13px 28px rgba(49,31,88,.08);
        }

        .pd-stat:hover::after { transform: scale(1.7); }
        .pd-stat-top { display: flex; align-items: center; justify-content: space-between; }
        .pd-stat-icon { width: 37px; height: 37px; display: grid; place-items: center; border-radius: 10px; font-size: 18px; transition: transform .25s; }
        .pd-stat:hover .pd-stat-icon { transform: rotate(-8deg) scale(1.08); }
        .pd-stat-number { margin-top: 15px; font-size: 27px; font-weight: 900; }
        .pd-stat-label { margin-top: 5px; color: #9691a5; font-size: 11px; }

        .pd-section { margin-top: 35px; }

        .pd-section-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          flex-wrap: wrap;
          margin-bottom: 18px;
        }

        .pd-heading-title { font-size: 19px; font-weight: 850; letter-spacing: -.45px; }
        .pd-heading-sub { margin-top: 5px; font-size: 11px; color: #9893a7; }

        .pd-search {
          display: flex;
          align-items: center;
          gap: 9px;
          width: min(260px,100%);
          padding: 10px 13px;
          border: 1px solid #eae7f1;
          border-radius: 9px;
          background: white;
          transition: border-color .2s,box-shadow .2s;
        }

        .pd-search:focus-within {
          border-color: #a995f2;
          box-shadow: 0 0 0 3px rgba(118,88,235,.09);
        }

        .pd-search input {
          width: 100%;
          min-width: 0;
          border: none;
          outline: none;
          background: transparent;
          font-size: 12px;
        }

        .pd-filters { display: flex; gap: 8px; margin-bottom: 18px; }

        .pd-filter {
          padding: 8px 13px;
          border: 1px solid #eae7f1;
          border-radius: 20px;
          background: white;
          color: #89849a;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
        }

        .pd-filter.active { background: #7658eb; color: white; border-color: #7658eb; }

        .pd-board-grid {
          display: grid;
          grid-template-columns: repeat(3,minmax(0,1fr));
          gap: 17px;
        }

        .pd-board-card {
          min-width: 0;
          background: white;
          overflow: hidden;
          border: 1px solid #eae6f2;
          border-radius: 14px;
          box-shadow: 0 7px 22px rgba(48,32,77,.055);
          animation: pdCardIn .4s ease both;
          transition: transform .22s,box-shadow .22s,border-color .22s;
        }

        .pd-board-card:hover {
          transform: translateY(-7px);
          border-color: #d9ceff;
          box-shadow: 0 19px 38px rgba(65,43,111,.13);
        }

        .pd-preview { height: 178px; position: relative; overflow: hidden; transition: filter .25s; }
        .pd-board-card:hover .pd-preview { filter: saturate(1.12); }

        .pd-preview-grid {
          position: absolute;
          inset: 0;
          background-image: radial-gradient(rgba(91,69,143,.24) 1px,transparent 1px);
          background-size: 18px 18px;
        }

        .pd-thumbnail-canvas { position: absolute; inset: 0; }

        .pd-thumbnail-object {
          position: absolute;
          border: 1px solid #ffffffaa;
          border-radius: 5px;
          box-shadow: 0 3px 8px #00000015;
          overflow: hidden;
          padding: 4px;
          font-size: 7px;
          color: #51475a;
          word-break: break-word;
          transition: transform .25s;
        }

        .pd-board-card:hover .pd-thumbnail-object { transform: scale(1.035); }
        .pd-thumbnail-object.pd-circle { border-radius: 50%; }
        .pd-thumbnail-object.pd-diamond { border-radius: 3px; transform: rotate(45deg); }
        .pd-thumbnail-object.pd-frame { background: #ffffff22 !important; border: 2px solid #8066c9; box-shadow: none; }
        .pd-thumbnail-object.pd-rect { border-radius: 3px; }

        .pd-thumbnail-line {
          position: absolute;
          height: 2px;
          background: #7864a5;
          transform: rotate(-15deg);
          transform-origin: left center;
        }

        .pd-empty-preview {
          position: absolute;
          inset: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 5px;
          color: #7658eb;
        }

        .pd-empty-preview span { font-size: 28px; }
        .pd-empty-preview strong { font-size: 11px; }
        .pd-empty-preview small { font-size: 9px; color: #777187; }
        .pd-preview-logo { position: absolute; right: 12px; bottom: 10px; color: #7658eb; font-weight: 950; font-size: 10px; }

        .pd-preview-count {
          position: absolute;
          left: 10px;
          bottom: 9px;
          padding: 4px 7px;
          border-radius: 10px;
          background: #ffffffd9;
          color: #6d6482;
          font-size: 8px;
          font-weight: 700;
        }

        .pd-card-body { padding: 17px; }
        .pd-card-title { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .pd-card-title strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; }
        .pd-card-meta { margin-top: 6px; color: #9691a5; font-size: 11px; }
        .pd-card-actions { display: flex; gap: 7px; margin-top: 14px; }

        .pd-open {
          flex: 1;
          border: none;
          border-radius: 8px;
          padding: 10px;
          background: #7658eb;
          color: white;
          font-size: 11px;
          font-weight: 800;
          cursor: pointer;
          box-shadow: 0 4px 10px rgba(118,88,235,.16);
          transition: transform .2s,box-shadow .2s;
        }

        .pd-open:hover { transform: translateY(-1px); box-shadow: 0 7px 15px rgba(118,88,235,.25); }

        .pd-icon-button {
          width: 34px;
          min-height: 34px;
          border: 1px solid #eae7f1;
          border-radius: 8px;
          background: white;
          color: #817b91;
          cursor: pointer;
          transition: transform .2s,background .2s,color .2s;
        }

        .pd-icon-button:hover { background: #f3efff; color: #7658eb; transform: translateY(-2px); }

        .pd-template-grid {
          display: grid;
          grid-template-columns: repeat(4,minmax(0,1fr));
          gap: 13px;
        }

        .pd-template {
          display: flex;
          align-items: flex-start;
          gap: 11px;
          min-width: 0;
          min-height: 94px;
          padding: 15px 12px;
          border: 1px solid #eeebf4;
          border-radius: 12px;
          background: white;
          text-align: left;
          cursor: pointer;
          transition: .2s;
          position: relative;
          overflow: hidden;
          box-shadow: 0 4px 14px rgba(49,31,88,.025);
        }

        .pd-template:hover {
          transform: translateY(-3px);
          border-color: #cfc2ff;
          box-shadow: 0 8px 20px #7658eb12;
        }

        .pd-template::after {
          content: "↗";
          position: absolute;
          right: 12px;
          bottom: 9px;
          color: #a69bbd;
          opacity: 0;
          transform: translate(-4px,4px);
          transition: .2s;
        }

        .pd-template:hover::after { opacity: 1; transform: translate(0,0); }

        .pd-template-icon {
          flex-shrink: 0;
          width: 37px;
          height: 37px;
          display: grid;
          place-items: center;
          border-radius: 10px;
          font-size: 19px;
          transition: transform .25s;
        }

        .pd-template:hover .pd-template-icon { transform: rotate(-8deg) scale(1.1); }
        .pd-template strong { display: block; font-size: 11px; }
        .pd-template small { display: block; margin-top: 5px; color: #9691a5; font-size: 9px; line-height: 1.5; }

        .pd-empty {
          grid-column: 1/-1;
          padding: 40px 20px;
          border: 1px dashed #dcd6ec;
          border-radius: 14px;
          background: linear-gradient(135deg,#fff,#faf8ff);
          color: #89849b;
          text-align: center;
          font-size: 13px;
        }

        .pd-footer { padding: 30px 0 5px; color: #aaa5b6; text-align: center; font-size: 10px; letter-spacing: .2px; }

        @keyframes pdCardIn {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes pdFloat {
          0%,100% { transform: translateY(0) rotate(0deg); }
          50% { transform: translateY(-13px) rotate(8deg); }
        }

        @keyframes pdOrbit { to { transform: rotate(360deg); } }

        @keyframes pdLogoGlow {
          0%,100% { filter: drop-shadow(0 0 0 rgba(118,88,235,0)); }
          50% { filter: drop-shadow(0 3px 8px rgba(118,88,235,.22)); }
        }

        @media(prefers-reduced-motion:reduce) {
          .premium-dashboard *,
          .premium-dashboard *::before,
          .premium-dashboard *::after {
            animation-duration: .01ms !important;
            animation-iteration-count: 1 !important;
            scroll-behavior: auto !important;
            transition-duration: .01ms !important;
          }
        }

        @media(max-width:1100px) {
          .pd-sidebar { width: 205px; }
          .pd-content { padding-left: 24px; padding-right: 24px; }
          .pd-board-grid { grid-template-columns: repeat(2,minmax(0,1fr)); }
        }

        @media(max-width:800px) {
          .pd-sidebar { width: 68px; padding: 20px 8px; }
          .pd-logo { font-size: 24px; text-align: center; padding: 0; }
          .pd-workspace { justify-content: center; padding: 10px 0; }
          .pd-workspace-text,.pd-nav-label,.pd-nav-text,.pd-sidebar-bottom { display: none; }
          .pd-nav-item { justify-content: center; padding: 12px 0; }
          .pd-content { padding-left: 16px; padding-right: 16px; }
          .pd-stats { grid-template-columns: repeat(2,minmax(0,1fr)); }
          .pd-template-grid { grid-template-columns: repeat(2,minmax(0,1fr)); }
          .pd-preview { height: 160px; }
          .pd-welcome { min-height: 205px; }
        }

        @media(max-width:520px) {
          .pd-welcome { padding: 24px 20px; align-items: flex-start; flex-direction: column; }
          .pd-board-grid { grid-template-columns: 1fr; }
          .pd-topbar { min-height: 65px; }
          .pd-content { padding-left: 12px; padding-right: 12px; }
          .pd-stats { gap: 9px; }
          .pd-stat { padding: 13px; }
          .pd-stat-number { font-size: 23px; }
        }
      `}</style>

      <aside className="pd-sidebar">
        <div className="pd-logo">miro.</div>

        <div className="pd-workspace">
          <div className="pd-workspace-icon">W</div>
          <div className="pd-workspace-text">
            <div className="pd-workspace-name">My Workspace</div>
            <div className="pd-workspace-sub">Personal workspace</div>
          </div>
        </div>

        <div className="pd-nav-label">WORKSPACE</div>

        {[
          ["Overview", "⌂"],
          ["All boards", "▦"],
          ["Recent", "◷"],
          ["Starred", "☆"],
          ["Templates", "▧"]
        ].map(([name, icon]) => (
          <button
            key={name}
            className={`pd-nav-item ${activeNav === name ? "active" : ""}`}
            onClick={() => {
              setActiveNav(name);
              if (name === "All boards" || name === "Overview") {
                setActiveFilter("All boards");
              }
              if (name === "Recent") setActiveFilter("Recent");
              if (name === "Templates") {
                document.getElementById("pd-templates")?.scrollIntoView({ behavior: "smooth" });
              }
            }}
          >
            <span className="pd-nav-icon">{icon}</span>
            <span className="pd-nav-text">{name}</span>
          </button>
        ))}

        <div className="pd-nav-label">CREATE</div>

        <button className="pd-nav-item" onClick={onCreate}>
          <span className="pd-nav-icon">＋</span>
          <span className="pd-nav-text">New board</span>
        </button>

        <div className="pd-sidebar-bottom">
          <strong>✨ Make ideas happen</strong>
          <p>Your creative space is ready. Start building something amazing.</p>
          <button onClick={onCreate}>Create a board</button>
        </div>
      </aside>

      <main className="pd-content">
        <header className="pd-topbar">
          <div className="pd-breadcrumb">Workspace / Overview</div>
          <div className="pd-top-actions">
            <button className="pd-notification" title="Notifications">♧</button>
            <div className="pd-top-avatar">U</div>
          </div>
        </header>

        <section className="pd-welcome">
          <div>
            <div className="pd-welcome-label">YOUR CREATIVE WORKSPACE</div>
            <h1>Welcome back! ✨</h1>
            <p>Great ideas begin with a blank canvas. What will you create today?</p>
          </div>
          <button className="pd-welcome-button" onClick={onCreate}>
            ＋ Create new board
          </button>
        </section>

        <section className="pd-stats">
          {[
            { label: "Total boards", value: boards.length, icon: "▦", color: "#eee8ff", accent: "#7658eb" },
            { label: "Workspace", value: "1", icon: "⌂", color: "#e2f5ff", accent: "#3899d4" },
            { label: "Board objects", value: totalObjects, icon: "✦", color: "#fff0e4", accent: "#e99455" },
            { label: "Ideas to explore", value: "∞", icon: "◎", color: "#e4f7ed", accent: "#3aab7b" }
          ].map(stat => (
            <div className="pd-stat" key={stat.label}>
              <div className="pd-stat-top">
                <span className="pd-stat-label">{stat.label}</span>
                <div className="pd-stat-icon" style={{ background: stat.color, color: stat.accent }}>
                  {stat.icon}
                </div>
              </div>
              <div className="pd-stat-number">{stat.value}</div>
              <div className="pd-stat-label">Keep creating something great</div>
            </div>
          ))}
        </section>

        <section className="pd-section">
          <div className="pd-section-heading">
            <div>
              <div className="pd-heading-title">
                Your boards <span style={{ color: "#9993a8", marginLeft: 8, fontSize: 13 }}>{boards.length}</span>
              </div>
              <div className="pd-heading-sub">Your ideas, organized in one place.</div>
            </div>

            <label className="pd-search">
              <span>⌕</span>
              <input
                placeholder="Search boards..."
                value={search}
                onChange={event => setSearch(event.target.value)}
              />
            </label>
          </div>

          <div className="pd-filters">
            {["All boards", "Recent"].map(filter => (
              <button
                key={filter}
                className={`pd-filter ${activeFilter === filter ? "active" : ""}`}
                onClick={() => {
                  setActiveFilter(filter);
                  setActiveNav(filter === "Recent" ? "Recent" : "All boards");
                }}
              >
                {filter}
              </button>
            ))}
          </div>

          <div className="pd-board-grid">
            {filteredBoards.map((board, index) => (
              <article className="pd-board-card" key={board.boardId}>
                <BoardThumbnail
                  objects={board.objects ?? []}
                  theme={themes[index % themes.length]}
                />

                <div className="pd-card-body">
                  <div className="pd-card-title">
                    <strong title={board.name}>{board.name}</strong>
                    <button
                      className="pd-icon-button"
                      title={starredIds.includes(board.boardId) ? "Remove from starred" : "Add to starred"}
                      onClick={() => toggleStar(board.boardId)}
                    >
                      {starredIds.includes(board.boardId) ? "★" : "☆"}
                    </button>
                  </div>

                  <div className="pd-card-meta">
                    Whiteboard · {formatDate(board.updatedAt)}
                  </div>

                  <div className="pd-card-actions">
                    <button className="pd-open" onClick={() => onOpen(board.boardId)}>
                      Open board →
                    </button>
                    <button className="pd-icon-button" title="Rename" onClick={() => handleRename(board)}>
                      ✎
                    </button>
                    <button className="pd-icon-button" title="Delete" onClick={() => handleDelete(board)}>
                      ×
                    </button>
                  </div>
                </div>
              </article>
            ))}

            {filteredBoards.length === 0 && (
              <div className="pd-empty">
                {search
                  ? "No boards found. Try another search."
                  : activeNav === "Starred"
                    ? "No starred boards yet. Click ☆ on a board to add it."
                    : "No boards yet. Create your first board!"}
              </div>
            )}
          </div>
        </section>

        <section className="pd-section" id="pd-templates">
          <div className="pd-section-heading">
            <div>
              <div className="pd-heading-title">Explore templates ✨</div>
              <div className="pd-heading-sub">Start with an idea and make it your own.</div>
            </div>
          </div>

          <div className="pd-template-grid">
            {templates.map(template => (
              <button
                className="pd-template"
                key={template.name}
                onClick={onCreate}
              >
                <div
                  className="pd-template-icon"
                  style={{ background: template.color, color: template.accent }}
                >
                  {template.icon}
                </div>
                <div>
                  <strong>{template.name}</strong>
                  <small>{template.description}</small>
                </div>
              </button>
            ))}
          </div>
        </section>

        <footer className="pd-footer">
          Made for great ideas · My Workspace
        </footer>
      </main>
    </div>
  );
}
