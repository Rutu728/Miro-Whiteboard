import { useState, useEffect, useRef } from "react";
import type { PointerEvent } from "react";
import Dashboard from "./Dashboard";

type Point = {
  x: number;
  y: number;
};

type BoardObject = {
  id: number;
  type: "note" | "rect" | "circle" | "diamond" | "frame" | "line" | "text" | "pen";
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  color: string;
  from?: number;
  to?: number;
  rotation?: number;
  points?: Point[];
  groupId?: number;
};

type BoardInfo = {
  boardId: string;
  name: string;
};

type CommentItem = {
  id: number;
  text: string;
  createdAt: string;
};

const API_URL = "https://miro-whiteboard-api.onrender.com/api";

const palette = [
  "#FFE58F",
  "#C8F7DC",
  "#D9D0FF",
  "#FFD6C9",
  "#A2D2FF",
  "#FFB3C6",
  "#FFFFFF",
  "#FFC6A5"
];

function App() {
  const [boards, setBoards] = useState<BoardInfo[]>([]);
  const [activeBoardId, setActiveBoardId] = useState<string | null>(null);
  const [boardName, setBoardName] = useState("Team Board");

  const [objects, setObjects] = useState<BoardObject[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const [marqueeRect, setMarqueeRect] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);

  const marqueeStart = useRef<{
    x: number;
    y: number;
    additive: boolean;
  } | null>(null);

  const [tool, setTool] = useState<
    "select" | "connect" | "pen" | "erase"
  >("select");

  const [zoom, setZoom] = useState(100);
  const [connectFrom, setConnectFrom] = useState<number | null>(null);

  const [past, setPast] = useState<BoardObject[][]>([]);
  const [future, setFuture] = useState<BoardObject[][]>([]);

  const [isDrawing, setIsDrawing] = useState(false);
  const [drawingPoints, setDrawingPoints] = useState<Point[]>([]);
  const [penColor, setPenColor] = useState("#7C3AED");
  const [penSize, setPenSize] = useState(3);

  const [aiInput, setAiInput] = useState("");
  const [aiResponse, setAiResponse] = useState(
    "Welcome! Your creative whiteboard assistant is ready."
  );

  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentInput, setCommentInput] = useState("");
  const [showComments, setShowComments] = useState(false);

  const [showColorPalette, setShowColorPalette] = useState(false);
  const [showAI, setShowAI] = useState(true);

  const [saveStatus, setSaveStatus] = useState("Loading...");
  const [isLoaded, setIsLoaded] = useState(false);
  const [boardLoading, setBoardLoading] = useState(true);
  const [showDashboard, setShowDashboard] = useState(true);

  const objectsRef = useRef<BoardObject[]>(objects);

  const isSpacePressed = useRef(false);

  const panStart = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);

  useEffect(() => {
    objectsRef.current = objects;
  }, [objects]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;

      if (
        e.code === "Space" &&
        target.tagName !== "INPUT" &&
        target.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        isSpacePressed.current = true;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        isSpacePressed.current = false;
      }
    };

    const handleBlur = () => {
      isSpacePressed.current = false;
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, []);

  // LOAD ALL BOARDS
  useEffect(() => {
    const loadBoards = async () => {
      try {
        const response = await fetch(`${API_URL}/boards`);

        if (!response.ok) {
          throw new Error("Unable to load boards");
        }

        const data: BoardInfo[] = await response.json();

        setBoards(data);

        if (data.length > 0) {
          setActiveBoardId(data[0].boardId);
        }
      } catch (error) {
        console.error(error);
        setSaveStatus("Connection failed");
      } finally {
        setBoardLoading(false);
      }
    };

    loadBoards();
  }, []);

  // LOAD SELECTED BOARD
  useEffect(() => {
    if (!activeBoardId) return;

    let cancelled = false;

    const loadBoard = async () => {
      setIsLoaded(false);
      setSaveStatus("Loading...");
      setSelected(null);
      setSelectedIds([]);
      setPast([]);
      setFuture([]);
      setConnectFrom(null);

      try {
        const response = await fetch(
          `${API_URL}/boards/${activeBoardId}`
        );

        if (!response.ok) {
          throw new Error("Failed to load selected board");
        }

        const data = await response.json();

        if (cancelled) return;

        setObjects(
          Array.isArray(data.objects) ? data.objects : []
        );

        setBoardName(data.name || "Untitled Board");
        setSaveStatus("Saved");
        setIsLoaded(true);
      } catch (error) {
        console.error(error);

        if (!cancelled) {
          setObjects([]);
          setSaveStatus("Load failed");
        }
      }
    };

    loadBoard();

    return () => {
      cancelled = true;
    };
  }, [activeBoardId]);
    // AUTO SAVE BOARD
  useEffect(() => {
    if (!isLoaded || !activeBoardId) return;

    const boardId = activeBoardId;

    const timer = window.setTimeout(async () => {
      try {
        setSaveStatus("Saving...");

        const response = await fetch(
          `${API_URL}/boards/${boardId}`,
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              name: boardName,
              objects
            })
          }
        );

        if (!response.ok) {
          throw new Error("Save failed");
        }

        setSaveStatus("Saved");
      } catch (error) {
        console.error(error);
        setSaveStatus("Save failed");
      }
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [objects, boardName, activeBoardId, isLoaded]);

  // CREATE BOARD
  const createBoard = async () => {
    const name = window.prompt("Enter new board name:");

    if (!name?.trim()) return;

    try {
      const response = await fetch(`${API_URL}/boards`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          name: name.trim()
        })
      });

      if (!response.ok) {
        throw new Error("Unable to create board");
      }

      const newBoard = await response.json();

      setBoards(prev => [
        ...prev,
        {
          boardId: newBoard.boardId,
          name: newBoard.name
        }
      ]);

      setIsLoaded(false);
      setActiveBoardId(newBoard.boardId);
      setShowDashboard(false);
    } catch (error) {
      console.error(error);
      window.alert("Board creation failed.");
    }
  };

  // RENAME ACTIVE BOARD
  const renameBoard = async () => {
    if (!activeBoardId) return;

    const name = window.prompt(
      "Enter new board name:",
      boardName
    );

    if (!name?.trim() || name.trim() === boardName) return;

    try {
      const response = await fetch(
        `${API_URL}/boards/${activeBoardId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            name: name.trim(),
            objects
          })
        }
      );

      if (!response.ok) {
        throw new Error("Rename failed");
      }

      setBoardName(name.trim());

      setBoards(prev =>
        prev.map(board =>
          board.boardId === activeBoardId
            ? { ...board, name: name.trim() }
            : board
        )
      );

      setSaveStatus("Saved");
    } catch (error) {
      console.error(error);
      window.alert("Unable to rename board.");
    }
  };

  // DELETE ACTIVE BOARD
  const deleteBoard = async () => {
    if (!activeBoardId) return;

    if (activeBoardId === "default") {
      window.alert("Default board cannot be deleted.");
      return;
    }

    if (!window.confirm(`Delete "${boardName}"?`)) return;

    try {
      const response = await fetch(
        `${API_URL}/boards/${activeBoardId}`,
        { method: "DELETE" }
      );

      if (!response.ok) {
        throw new Error("Delete failed");
      }

      const remaining = boards.filter(
        board => board.boardId !== activeBoardId
      );

      setBoards(remaining);
      setIsLoaded(false);

      if (remaining.length > 0) {
        setActiveBoardId(remaining[0].boardId);
      } else {
        setActiveBoardId(null);
        setObjects([]);
        setShowDashboard(true);
      }
    } catch (error) {
      console.error(error);
      window.alert("Unable to delete board.");
    }
  };

  // RENAME BOARD FROM DASHBOARD
  const renameBoardById = async (
    boardId: string,
    name: string
  ) => {
    if (!name.trim()) return;

    try {
      const getResponse = await fetch(
        `${API_URL}/boards/${boardId}`
      );

      if (!getResponse.ok) {
        throw new Error("Unable to load board");
      }

      const current = await getResponse.json();

      const response = await fetch(
        `${API_URL}/boards/${boardId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            name: name.trim(),
            objects: current.objects ?? []
          })
        }
      );

      if (!response.ok) {
        throw new Error("Rename failed");
      }

      setBoards(prev =>
        prev.map(item =>
          item.boardId === boardId
            ? { ...item, name: name.trim() }
            : item
        )
      );

      if (activeBoardId === boardId) {
        setBoardName(name.trim());
      }
    } catch (error) {
      console.error(error);
      window.alert("Unable to rename board.");
    }
  };

  // DELETE BOARD FROM DASHBOARD
  const deleteBoardById = async (boardId: string) => {
    if (boardId === "default") {
      window.alert("Default board cannot be deleted.");
      return;
    }

    const board = boards.find(
      item => item.boardId === boardId
    );

    if (!board || !window.confirm(`Delete "${board.name}"?`)) {
      return;
    }

    try {
      const response = await fetch(
        `${API_URL}/boards/${boardId}`,
        { method: "DELETE" }
      );

      if (!response.ok) {
        throw new Error("Delete failed");
      }

      const remaining = boards.filter(
        item => item.boardId !== boardId
      );

      setBoards(remaining);

      if (activeBoardId === boardId) {
        setIsLoaded(false);
        setActiveBoardId(remaining[0]?.boardId ?? null);

        if (remaining.length === 0) {
          setObjects([]);
          setShowDashboard(true);
        }
      }
    } catch (error) {
      console.error(error);
      window.alert("Unable to delete board.");
    }
  };

  // SWITCH BOARD
  const switchBoard = (boardId: string) => {
    if (boardId === activeBoardId) {
      setShowDashboard(false);
      return;
    }

    setIsLoaded(false);
    setActiveBoardId(boardId);
    setShowDashboard(false);
  };

  // COMMIT OBJECT CHANGES
  const commit = (next: BoardObject[]) => {
    setPast(prev => [...prev, objectsRef.current]);
    setFuture([]);
    setObjects(next);
  };

  // UNDO
  const undo = () => {
    if (past.length === 0) return;

    const previous = past[past.length - 1];

    setFuture(prev => [objectsRef.current, ...prev]);
    setPast(prev => prev.slice(0, -1));
    setObjects(previous);
    setSelected(null);
    setSelectedIds([]);
  };

  // REDO
  const redo = () => {
    if (future.length === 0) return;

    const next = future[0];

    setPast(prev => [...prev, objectsRef.current]);
    setFuture(prev => prev.slice(1));
    setObjects(next);
    setSelected(null);
    setSelectedIds([]);
  };
    // ADD OBJECT
  const addObject = (type: BoardObject["type"]) => {
    const id = Date.now();

    const newObject: BoardObject = {
      id,
      type,
      x: 180 + Math.random() * 200,
      y: 150 + Math.random() * 150,

      w:
        type === "frame" ? 400 :
        type === "note" ? 190 :
        type === "text" ? 220 : 150,

      h:
        type === "frame" ? 280 :
        type === "note" ? 175 :
        type === "text" ? 80 : 100,

      text:
        type === "note" ? "Write your idea..." :
        type === "frame" ? "Frame title" :
        type === "circle" ? "Circle" :
        type === "diamond" ? "Decision" :
        type === "text" ? "Add your text" :
        "New shape",

      color:
        type === "note"
          ? palette[objects.length % palette.length]
          : type === "frame"
            ? "#8054E9"
            : "#CBE3FF"
    };

    commit([...objects, newObject]);
    setSelected(id);
    setSelectedIds([id]);
    setTool("select");
  };

  // DELETE SELECTED OBJECTS
  const deleteSelected = () => {
    const idsToDelete = new Set(
      selectedIds.length > 0
        ? selectedIds
        : selected !== null
          ? [selected]
          : []
    );

    if (idsToDelete.size === 0) return;

    commit(
      objects.filter(
        obj =>
          !idsToDelete.has(obj.id) &&
          !idsToDelete.has(obj.from ?? -1) &&
          !idsToDelete.has(obj.to ?? -1)
      )
    );

    setSelected(null);
    setSelectedIds([]);
    setShowColorPalette(false);
  };

  // UPDATE OBJECT TEXT
  const updateText = (id: number, text: string) => {
    setObjects(prev =>
      prev.map(obj =>
        obj.id === id ? { ...obj, text } : obj
      )
    );
  };

  // DUPLICATE SELECTED OBJECTS
  const duplicateSelected = () => {
    const ids = selectedIds.length > 0
      ? selectedIds
      : selected !== null
        ? [selected]
        : [];

    if (ids.length === 0) return;

    const selectedObjects = objects.filter(obj => ids.includes(obj.id));
    const newIds = new Map<number, number>();

    selectedObjects.forEach((obj, index) => {
      newIds.set(obj.id, Date.now() + index + 1);
    });

    const groupMap = new Map<number, number>();

    selectedObjects.forEach(obj => {
      if (obj.groupId !== undefined && !groupMap.has(obj.groupId)) {
        groupMap.set(obj.groupId, Date.now() + 1000 + groupMap.size);
      }
    });

    const copies = selectedObjects.map(obj => ({
      ...obj,
      id: newIds.get(obj.id)!,
      x: obj.x + 35,
      y: obj.y + 35,
      from: obj.from !== undefined ? newIds.get(obj.from) ?? obj.from : undefined,
      to: obj.to !== undefined ? newIds.get(obj.to) ?? obj.to : undefined,
      groupId: obj.groupId !== undefined ? groupMap.get(obj.groupId) : undefined,
      points: obj.points?.map(point => ({ ...point }))
    }));

    commit([...objects, ...copies]);

    const newSelection = copies.map(obj => obj.id);
    setSelectedIds(newSelection);
    setSelected(newSelection[0] ?? null);
    setShowColorPalette(false);
  };

  // GROUP SELECTED OBJECTS
  const groupSelected = () => {
    if (selectedIds.length < 2) return;

    const groupId = Date.now();

    commit(objects.map(obj =>
      selectedIds.includes(obj.id) ? { ...obj, groupId } : obj
    ));
  };

  // UNGROUP SELECTED OBJECTS
  const ungroupSelected = () => {
    const groupIds = new Set(
      objects
        .filter(obj => selectedIds.includes(obj.id))
        .map(obj => obj.groupId)
        .filter((id): id is number => id !== undefined)
    );

    if (groupIds.size === 0) return;

    commit(objects.map(obj =>
      obj.groupId !== undefined && groupIds.has(obj.groupId)
        ? { ...obj, groupId: undefined }
        : obj
    ));
  };

  // CHANGE OBJECT COLOR
  const changeSelectedColor = (color: string) => {
    if (selected === null) return;

    commit(
      objects.map(item =>
        item.id === selected
          ? { ...item, color }
          : item
      )
    );

    setShowColorPalette(false);
  };

  // OBJECT CENTER
  const center = (id?: number) => {
    const obj = objects.find(item => item.id === id);

    if (!obj) {
      return { x: 0, y: 0 };
    }

    return {
      x: obj.x + obj.w / 2,
      y: obj.y + obj.h / 2
    };
  };

  // CONNECT OBJECTS
  const connectObjects = (obj: BoardObject) => {
    if (connectFrom === null) {
      setConnectFrom(obj.id);
      setSelected(obj.id);
      return;
    }

    if (connectFrom === obj.id) {
      setConnectFrom(null);
      return;
    }

    const line: BoardObject = {
      id: Date.now(),
      type: "line",
      x: 0,
      y: 0,
      w: 0,
      h: 0,
      text: "",
      color: "#8054e9",
      from: connectFrom,
      to: obj.id
    };

    commit([...objects, line]);
    setConnectFrom(null);
    setTool("select");
  };
    // DRAG OBJECTS / MULTI-SELECT
  const startDrag = (
    e: PointerEvent<HTMLDivElement>,
    obj: BoardObject
  ) => {
    e.stopPropagation();

    if (tool === "erase") {
      commit(objects.filter(item => item.id !== obj.id));
      setSelected(null);
      setSelectedIds([]);
      return;
    }

    if (tool === "connect") {
      connectObjects(obj);
      return;
    }

    if (tool !== "select") return;

    let currentSelection = [...selectedIds];

    if (e.ctrlKey || e.metaKey || e.shiftKey) {
      currentSelection = currentSelection.includes(obj.id)
        ? currentSelection.filter(id => id !== obj.id)
        : [...currentSelection, obj.id];

      setSelectedIds(currentSelection);
      setSelected(currentSelection[currentSelection.length - 1] ?? null);
      return;
    }

    if (!currentSelection.includes(obj.id)) {
      currentSelection = [obj.id];
      setSelectedIds(currentSelection);
      setSelected(obj.id);
    }

    setShowColorPalette(false);

    const movingObjects = objects.filter(item =>
      currentSelection.includes(item.id) ||
      (item.groupId !== undefined &&
        objects.some(selectedItem =>
          currentSelection.includes(selectedItem.id) &&
          selectedItem.groupId === item.groupId
        ))
    );

    const originals = movingObjects.map(item => ({
      id: item.id,
      x: item.x,
      y: item.y
    }));

    const startX = e.clientX;
    const startY = e.clientY;
    const scale = zoom / 100;

    setPast(prev => [...prev, objectsRef.current]);
    setFuture([]);

    const move = (event: globalThis.PointerEvent) => {
      const dx = (event.clientX - startX) / scale;
      const dy = (event.clientY - startY) / scale;

      const positions = new Map(
        originals.map(item => [
          item.id,
          { x: item.x + dx, y: item.y + dy }
        ])
      );

      setObjects(prev => prev.map(item => {
        const position = positions.get(item.id);
        return position ? { ...item, ...position } : item;
      }));
    };

    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  };

  // RESIZE OBJECT
  const startResize = (
    e: PointerEvent<HTMLDivElement>,
    obj: BoardObject,
    corner: "nw" | "ne" | "sw" | "se"
  ) => {
    e.preventDefault();
    e.stopPropagation();

    const startX = e.clientX;
    const startY = e.clientY;

    const original = {
      x: obj.x,
      y: obj.y,
      w: obj.w,
      h: obj.h
    };

    const scale = zoom / 100;

    setPast(prev => [...prev, objectsRef.current]);
    setFuture([]);

    const move = (event: globalThis.PointerEvent) => {
      const dx = (event.clientX - startX) / scale;
      const dy = (event.clientY - startY) / scale;

      let nextX = original.x;
      let nextY = original.y;
      let nextW = original.w;
      let nextH = original.h;

      if (corner.includes("e")) {
        nextW = Math.max(60, original.w + dx);
      }

      if (corner.includes("s")) {
        nextH = Math.max(50, original.h + dy);
      }

      if (corner.includes("w")) {
        nextW = Math.max(60, original.w - dx);
        nextX = original.x + original.w - nextW;
      }

      if (corner.includes("n")) {
        nextH = Math.max(50, original.h - dy);
        nextY = original.y + original.h - nextH;
      }

      setObjects(prev =>
        prev.map(item =>
          item.id === obj.id
            ? {
                ...item,
                x: nextX,
                y: nextY,
                w: nextW,
                h: nextH
              }
            : item
        )
      );
    };

    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  };

  // ROTATE OBJECT
  const startRotate = (
    e: PointerEvent<HTMLDivElement>,
    obj: BoardObject
  ) => {
    e.preventDefault();
    e.stopPropagation();

    const element = document.getElementById(
      `whiteboard-object-${obj.id}`
    );

    if (!element) return;

    const rect = element.getBoundingClientRect();

    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const startAngle =
      Math.atan2(
        e.clientY - centerY,
        e.clientX - centerX
      ) * 180 / Math.PI;

    const originalRotation = obj.rotation ?? 0;

    setPast(prev => [...prev, objectsRef.current]);
    setFuture([]);

    const move = (event: globalThis.PointerEvent) => {
      const angle =
        Math.atan2(
          event.clientY - centerY,
          event.clientX - centerX
        ) * 180 / Math.PI;

      setObjects(prev =>
        prev.map(item =>
          item.id === obj.id
            ? {
                ...item,
                rotation: originalRotation + angle - startAngle
              }
            : item
        )
      );
    };

    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  };
    // GET CANVAS POINT
  const getCanvasPoint = (
    clientX: number,
    clientY: number
  ): Point => {
    const workspace = document.querySelector(
      ".workspace"
    ) as HTMLElement | null;

    const rect = workspace?.getBoundingClientRect();

    if (!rect) {
      return { x: clientX, y: clientY };
    }

    const scale = zoom / 100;

    return {
      x: (clientX - rect.left) / scale,
      y: (clientY - rect.top) / scale
    };
  };

  // MARQUEE SELECTION - START
  const startMarqueeSelection = (
    e: PointerEvent<HTMLElement>
  ) => {
    if (tool !== "select") return;

    const point = getCanvasPoint(e.clientX, e.clientY);

    const additive =
      e.ctrlKey || e.metaKey || e.shiftKey;

    marqueeStart.current = {
      x: point.x,
      y: point.y,
      additive
    };

    e.currentTarget.setPointerCapture(e.pointerId);

    setMarqueeRect({
      x: point.x,
      y: point.y,
      w: 0,
      h: 0
    });

    if (!additive) {
      setSelected(null);
      setSelectedIds([]);
    }

    setShowColorPalette(false);
    e.preventDefault();
  };

  // UPDATE MARQUEE SELECTION
  const updateMarqueeSelection = (
    e: PointerEvent<HTMLElement>
  ) => {
    if (!marqueeStart.current) return;

    const point = getCanvasPoint(e.clientX, e.clientY);
    const start = marqueeStart.current;

    setMarqueeRect({
      x: Math.min(start.x, point.x),
      y: Math.min(start.y, point.y),
      w: Math.abs(point.x - start.x),
      h: Math.abs(point.y - start.y)
    });
  };

  // FINISH MARQUEE SELECTION
  const finishMarqueeSelection = (
    e: PointerEvent<HTMLElement>
  ) => {
    if (!marqueeStart.current) return;

    const start = marqueeStart.current;
    const point = getCanvasPoint(e.clientX, e.clientY);

    const selection = {
      x: Math.min(start.x, point.x),
      y: Math.min(start.y, point.y),
      w: Math.abs(point.x - start.x),
      h: Math.abs(point.y - start.y)
    };

    const selectedObjects = objects.filter(obj => {
      if (obj.type === "line" || obj.type === "pen") {
        return false;
      }

      return (
        obj.x <= selection.x + selection.w &&
        obj.x + obj.w >= selection.x &&
        obj.y <= selection.y + selection.h &&
        obj.y + obj.h >= selection.y
      );
    });

    const newIds = selectedObjects.map(obj => obj.id);

    const finalIds = start.additive
      ? [...new Set([...selectedIds, ...newIds])]
      : newIds;

    setSelectedIds(finalIds);
    setSelected(finalIds[finalIds.length - 1] ?? null);

    marqueeStart.current = null;
    setMarqueeRect(null);
  };

  // CANCEL MARQUEE SELECTION
  const cancelMarqueeSelection = () => {
    marqueeStart.current = null;
    setMarqueeRect(null);
  };

  // PEN DRAWING
  const startDrawing = (
    e: PointerEvent<HTMLElement>
  ) => {
    if (tool !== "pen") return;

    e.preventDefault();

    const point = getCanvasPoint(
      e.clientX,
      e.clientY
    );

    setIsDrawing(true);
    setDrawingPoints([point]);
  };

  const continueDrawing = (
    e: PointerEvent<HTMLElement>
  ) => {
    if (!isDrawing || tool !== "pen") return;

    const point = getCanvasPoint(
      e.clientX,
      e.clientY
    );

    setDrawingPoints(prev => [...prev, point]);
  };

  const finishDrawing = () => {
    if (!isDrawing) return;

    setIsDrawing(false);

    if (drawingPoints.length < 2) {
      setDrawingPoints([]);
      return;
    }

    const minX = Math.min(
      ...drawingPoints.map(point => point.x)
    );

    const minY = Math.min(
      ...drawingPoints.map(point => point.y)
    );

    const maxX = Math.max(
      ...drawingPoints.map(point => point.x)
    );

    const maxY = Math.max(
      ...drawingPoints.map(point => point.y)
    );

    const penObject: BoardObject = {
      id: Date.now(),
      type: "pen",
      x: minX,
      y: minY,
      w: Math.max(1, maxX - minX),
      h: Math.max(1, maxY - minY),
      text: "",
      color: penColor,
      points: drawingPoints.map(point => ({
        x: point.x - minX,
        y: point.y - minY
      }))
    };

    commit([...objects, penObject]);
    setDrawingPoints([]);
  };

  // ERASE PEN STROKE
  const erasePenStroke = (id: number) => {
    if (tool !== "erase") return;

    commit(objects.filter(obj => obj.id !== id));
  };

  // START CANVAS PAN
  const startCanvasPan = (
    e: PointerEvent<HTMLElement>
  ): boolean => {
    if (
      e.button !== 1 &&
      !(e.button === 0 && isSpacePressed.current)
    ) {
      return false;
    }

    e.preventDefault();

    const canvas = e.currentTarget;

    panStart.current = {
      x: e.clientX,
      y: e.clientY,
      left: canvas.scrollLeft,
      top: canvas.scrollTop
    };

    canvas.setPointerCapture(e.pointerId);

    return true;
  };

  // MOVE CANVAS PAN
  const moveCanvasPan = (
    e: PointerEvent<HTMLElement>
  ): boolean => {
    if (!panStart.current) return false;

    const canvas = e.currentTarget;

    const dx = e.clientX - panStart.current.x;
    const dy = e.clientY - panStart.current.y;

    canvas.scrollLeft = panStart.current.left - dx;
    canvas.scrollTop = panStart.current.top - dy;

    return true;
  };

  // STOP CANVAS PAN
  const stopCanvasPan = () => {
    panStart.current = null;
  };

  // CENTER CANVAS
  const centerCanvas = () => {
    const canvas = document.querySelector(
      ".canvas"
    ) as HTMLElement | null;

    if (canvas) {
      canvas.scrollTo({
        left: 0,
        top: 0,
        behavior: "smooth"
      });
    }

    setZoom(100);
  };
    // AI ASSISTANT
  const askAI = () => {
    const q = aiInput.toLowerCase().trim();

    if (!q) return;

    if (q.includes("summary")) {
      setAiResponse(
        "Board Summary:\n" +
        objects
          .filter(obj => obj.type !== "line" && obj.type !== "pen")
          .map(obj => "• " + obj.text)
          .join("\n")
      );
    } else if (
      q.includes("group") ||
      q.includes("cluster") ||
      q.includes("ideas")
    ) {
      setAiResponse(
        "Suggested themes:\n• Planning\n• Development\n• Design\n• Testing"
      );
    } else if (
      q.includes("diagram") ||
      q.includes("architecture")
    ) {
      setAiResponse(
        "Suggested architecture:\nFrontend → API → Backend → MongoDB"
      );
    } else if (
      q.includes("action") ||
      q.includes("plan")
    ) {
      setAiResponse(
        "Suggested Action Plan:\n1. Define requirements\n2. Assign tasks\n3. Develop features\n4. Test solution\n5. Review progress"
      );
    } else {
      setAiResponse(
        "Try asking me to summarize your board, group ideas or suggest an architecture."
      );
    }

    setAiInput("");
  };

  // COMMENTS
  const addComment = () => {
    if (!commentInput.trim()) return;

    const newComment: CommentItem = {
      id: Date.now(),
      text: commentInput.trim(),
      createdAt: new Date().toLocaleString()
    };

    setComments(prev => [...prev, newComment]);
    setCommentInput("");
  };

  // EXPORT BOARD
  const exportBoard = () => {
    const data = {
      boardName,
      objects,
      exportedAt: new Date().toISOString()
    };

    const blob = new Blob(
      [JSON.stringify(data, null, 2)],
      { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `${boardName.replace(/\s+/g, "-")}.json`;

    link.click();

    URL.revokeObjectURL(url);
  };

  // SHARE BOARD
  const shareBoard = async () => {
    const data = JSON.stringify(
      {
        boardName,
        objects
      },
      null,
      2
    );

    try {
      await navigator.clipboard.writeText(data);
      window.alert("Board data copied successfully!");
    } catch {
      window.alert("Unable to copy. Please use Export.");
    }
  };

  // LOADING SCREEN
  if (boardLoading) {
    return (
      <div className="loading-screen">
        <div className="loader"></div>
        <h2>Preparing your workspace...</h2>
      </div>
    );
  }

  // DASHBOARD
  if (showDashboard) {
    return (
      <Dashboard
        boards={boards}
        onCreate={createBoard}
        onOpen={(boardId) => {
          switchBoard(boardId);
          setShowDashboard(false);
        }}
        onRename={renameBoardById}
        onDelete={deleteBoardById}
      />
    );
  }

  // TOOLBAR COLORS
  const colors = [
    "#FFE66D",
    "#FFB3C6",
    "#B8F2E6",
    "#CDB4DB",
    "#A2D2FF",
    "#FFC6A5",
    "#FFFFFF",
    "#D9E2EC"
  ];
    return (
    <div className="app">
      {/* MAIN AREA */}
      <main className="main-area">
        <aside className="toolbar">
          <button
            className={tool === "select" ? "active" : ""}
            onClick={() => setTool("select")}
            title="Select"
          >
            ↖
          </button>

          <button
            className={tool === "pen" ? "active" : ""}
            onClick={() => setTool("pen")}
            title="Pen"
          >
            ✎
          </button>

          <button
            className={tool === "erase" ? "active" : ""}
            onClick={() => setTool("erase")}
            title="Eraser"
          >
            ◩
          </button>

          <div className="toolbar-divider" />

          <button onClick={() => addObject("note")} title="Sticky Note">
            ▧
          </button>

          <button onClick={() => addObject("text")} title="Text">
            T
          </button>

          <button onClick={() => addObject("rect")} title="Rectangle">
            ▭
          </button>

          <button onClick={() => addObject("circle")} title="Circle">
            ◯
          </button>

          <button onClick={() => addObject("diamond")} title="Diamond">
            ◇
          </button>

          <button onClick={() => addObject("frame")} title="Frame">
            ▣
          </button>

          <div className="toolbar-divider" />

          <button
            className={tool === "connect" ? "active" : ""}
            onClick={() => {
              setTool("connect");
              setConnectFrom(null);
            }}
            title="Connect"
          >
            ↗
          </button>

          <button
            className={showAI ? "active" : ""}
            onClick={() => setShowAI(prev => !prev)}
            title="AI Assistant"
          >
            ✨
          </button>

          {selectedIds.length > 0 && (
            <>
              <div className="toolbar-divider" />

              <button onClick={duplicateSelected} title="Duplicate">
                ⧉
              </button>

              {selectedIds.length > 1 && (
                <>
                  <button onClick={groupSelected} title="Group">
                    ▣
                  </button>

                  <button onClick={ungroupSelected} title="Ungroup">
                    ▢
                  </button>
                </>
              )}

              <button onClick={deleteSelected} title="Delete">
                🗑
              </button>
            </>
          )}
        </aside>

        {/* CANVAS WITH PAN */}
        <section
          className="canvas"
          onPointerDown={(e) => {
            if (startCanvasPan(e)) return;

            if (tool === "pen") {
              startDrawing(e);
              return;
            }

            if (tool === "select") {
              const target = e.target as HTMLElement;

              if (
                target === e.currentTarget ||
                target.classList.contains("workspace") ||
                target.classList.contains("connector-layer")
              ) {
                startMarqueeSelection(e);
              }
            }
          }}
          onPointerMove={(e) => {
            if (moveCanvasPan(e)) return;

            if (marqueeStart.current) {
              updateMarqueeSelection(e);
              return;
            }

            continueDrawing(e);
          }}
          onPointerUp={(e) => {
            stopCanvasPan();
            finishMarqueeSelection(e);
            finishDrawing();
          }}
          onPointerCancel={() => {
            stopCanvasPan();
            cancelMarqueeSelection();
            finishDrawing();
          }}
        >
          <div
            className="workspace"
            style={{
              transform: `scale(${zoom / 100})`
            }}
          >
            <svg className="connector-layer">
              <defs>
                <marker
                  id="arrowhead"
                  markerWidth="10"
                  markerHeight="7"
                  refX="9"
                  refY="3.5"
                  orient="auto"
                >
                  <polygon
                    points="0 0, 10 3.5, 0 7"
                    fill="#8054e9"
                  />
                </marker>
              </defs>

              {objects
                .filter(obj => obj.type === "line")
                .map(obj => {
                  const from = objects.find(
                    item => item.id === obj.from
                  );

                  const to = objects.find(
                    item => item.id === obj.to
                  );

                  if (!from || !to) return null;

                  return (
                    <line
                      key={obj.id}
                      x1={center(from.id).x}
                      y1={center(from.id).y}
                      x2={center(to.id).x}
                      y2={center(to.id).y}
                      stroke={obj.color}
                      strokeWidth="3"
                      markerEnd="url(#arrowhead)"
                    />
                  );
                })}

              {objects
                .filter(obj => obj.type === "pen" && obj.points)
                .map(stroke => (
                  <polyline
                    key={stroke.id}
                    className="pen-stroke"
                    points={stroke.points!
                      .map(
                        point =>
                          `${stroke.x + point.x},${stroke.y + point.y}`
                      )
                      .join(" ")}
                    stroke={stroke.color}
                    strokeWidth={penSize}
                    onPointerDown={(e) => {
                      if (tool !== "erase") return;
                      e.stopPropagation();
                      erasePenStroke(stroke.id);
                    }}
                  />
                ))}

              {isDrawing && drawingPoints.length > 1 && (
                <polyline
                  className="pen-stroke"
                  points={drawingPoints
                    .map(point => `${point.x},${point.y}`)
                    .join(" ")}
                  stroke={penColor}
                  strokeWidth={penSize}
                />
              )}
            </svg>

            {/* MARQUEE SELECTION RECTANGLE */}
            {marqueeRect && (
              <div
                className="marquee-selection"
                style={{
                  left: marqueeRect.x,
                  top: marqueeRect.y,
                  width: marqueeRect.w,
                  height: marqueeRect.h
                }}
              />
            )}
                        {/* WHITEBOARD OBJECTS */}
            {objects
              .filter(obj => obj.type !== "line" && obj.type !== "pen")
              .map(obj => (
                <div
                  key={obj.id}
                  id={`whiteboard-object-${obj.id}`}
                  className={`object ${obj.type} ${
                    selectedIds.includes(obj.id) || selected === obj.id
                      ? "selected"
                      : ""
                  }`}
                  style={{
                    left: obj.x,
                    top: obj.y,
                    width: obj.w,
                    height: obj.h,
                    background:
                      obj.type === "frame" || obj.type === "text"
                        ? "transparent"
                        : obj.color,
                    transform: `rotate(${obj.rotation ?? 0}deg)`
                  }}
                  onPointerDown={(e) => startDrag(e, obj)}
                >
                  {obj.type === "note" || obj.type === "text" ? (
                    <textarea
                      value={obj.text}
                      onChange={(e) =>
                        updateText(obj.id, e.target.value)
                      }
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setSelected(obj.id);
                      }}
                      placeholder="Write here..."
                    />
                  ) : (
                    <span>{obj.text}</span>
                  )}

                  {selected === obj.id &&
                    selectedIds.length <= 1 &&
                    tool === "select" && (
                      <>
                        <div
                          className="rotate-handle"
                          onPointerDown={(e) => startRotate(e, obj)}
                        >
                          ↻
                        </div>

                        {(
                          ["nw", "ne", "sw", "se"] as const
                        ).map(position => (
                          <div
                            key={position}
                            className={`resize-handle ${position}`}
                            onPointerDown={(e) =>
                              startResize(e, obj, position)
                            }
                          />
                        ))}

                        <div
                          className="object-actions"
                          onPointerDown={(e) => e.stopPropagation()}
                        >
                          <button onClick={duplicateSelected}>
                            ⧉
                          </button>

                          <button
                            onClick={() =>
                              setShowColorPalette(prev => !prev)
                            }
                          >
                            🎨
                          </button>

                          <button onClick={deleteSelected}>
                            🗑
                          </button>
                        </div>

                        {showColorPalette && (
                          <div
                            className="color-palette"
                            onPointerDown={(e) => e.stopPropagation()}
                          >
                            {colors.map(color => (
                              <button
                                key={color}
                                style={{ background: color }}
                                onClick={() =>
                                  changeSelectedColor(color)
                                }
                              />
                            ))}
                          </div>
                        )}
                      </>
                    )}
                </div>
              ))}
          </div>
        </section>
                {/* AI PANEL */}
        {showAI && (
          <aside className="ai-panel">
            <div className="ai-header">
              <span>✦ AI Assistant</span>
              <span className="ai-status">● ONLINE</span>
            </div>

            <p className="ai-description">
              Your creative whiteboard assistant. Ask me to organize
              ideas, brainstorm, or summarize your board.
            </p>

            <div className="ai-suggestions">
              <button onClick={() => setAiInput("Summarize my board")}>
                ✨ Summarize board
              </button>

              <button onClick={() => setAiInput("Generate new ideas")}>
                💡 Generate ideas
              </button>

              <button onClick={() => setAiInput("Create an action plan")}>
                🎯 Create action plan
              </button>

              <button
                onClick={() => setAiInput("Suggest an architecture diagram")}
              >
                🧩 Architecture ideas
              </button>
            </div>

            {aiResponse && (
              <div className="ai-response">
                <strong>AI Response</strong>
                <p>{aiResponse}</p>
              </div>
            )}

            <div className="ai-input-area">
              <textarea
                value={aiInput}
                onChange={(e) => setAiInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    askAI();
                  }
                }}
                placeholder="Ask anything..."
              />

              <button onClick={askAI}>
                Generate ✦
              </button>
            </div>
          </aside>
        )}
      </main>

      {/* COMMENTS PANEL */}
      {showComments && (
        <div className="comments-panel">
          <div className="comments-header">
            <strong>💬 Comments</strong>

            <button onClick={() => setShowComments(false)}>
              ✕
            </button>
          </div>

          <div className="comments-list">
            {comments.length === 0 ? (
              <p className="empty-comments">
                No comments yet. Start a discussion!
              </p>
            ) : (
              comments.map(comment => (
                <div className="comment-item" key={comment.id}>
                  <div className="comment-avatar">U</div>

                  <div>
                    <strong>You</strong>
                    <p>{comment.text}</p>
                    <small>{comment.createdAt}</small>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="comment-input">
            <input
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") addComment();
              }}
              placeholder="Write a comment..."
            />

            <button onClick={addComment}>
              Send
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;