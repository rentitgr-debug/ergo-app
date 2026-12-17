
import { useEffect, useRef, useState } from "react";
import Modal from "../common/Modal";

const W = 1000;
const H = 600;

const fmtLen = (px, scale) => {
  const meters = px / scale;
  return meters >= 1
    ? `${meters.toFixed(2)} μ`
    : `${Math.round(meters * 100)} εκ.`;
};

function snapEnd(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (!len) return b;

  const angle = Math.atan2(dy, dx);
  const snapped = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);

  return Math.abs(angle - snapped) < 0.17
    ? {
        x: Math.round(a.x + len * Math.cos(snapped)),
        y: Math.round(a.y + len * Math.sin(snapped)),
      }
    : b;
}

const clone = (value) => JSON.parse(JSON.stringify(value));

const distanceToSegment = (p, a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y;
  const length2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};

const sampledPath = (shape) => {
  if (shape.t === "freehand") return shape.points || [{ x: shape.x1, y: shape.y1 }, { x: shape.x2, y: shape.y2 }];
  if (shape.t === "line" || shape.t === "arrow") return [{ x: shape.x1, y: shape.y1 }, { x: shape.x2, y: shape.y2 }];
  const x1 = shape.x1, y1 = shape.y1, x2 = shape.x2, y2 = shape.y2;
  const left = Math.min(x1, x2), right = Math.max(x1, x2);
  const top = Math.min(y1, y2), bottom = Math.max(y1, y2);
  if (shape.t === "rect") return [
    { x: left, y: top }, { x: right, y: top }, { x: right, y: bottom },
    { x: left, y: bottom }, { x: left, y: top },
  ];
  if (shape.t === "triangle") return [
    { x: x1, y: y2 }, { x: (x1 + x2) / 2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 },
  ];
  if (shape.t === "diamond") return [
    { x: (left + right) / 2, y: top }, { x: right, y: (top + bottom) / 2 },
    { x: (left + right) / 2, y: bottom }, { x: left, y: (top + bottom) / 2 },
    { x: (left + right) / 2, y: top },
  ];
  if (shape.t === "ellipse") {
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
    const rx = Math.abs(x2 - x1) / 2, ry = Math.abs(y2 - y1) / 2;
    return Array.from({ length: 97 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 96;
      return { x: cx + Math.cos(angle) * rx, y: cy + Math.sin(angle) * ry };
    });
  }
  return [];
};

const eraseFromShape = (shape, eraserPoints, radius = 12) => {
  const path = sampledPath(shape);
  if (path.length < 2) return [shape];
  const kept = [];
  let segment = [];
  const isErased = (point) => eraserPoints.some((eraserPoint) => Math.hypot(point.x - eraserPoint.x, point.y - eraserPoint.y) <= radius);
  for (let i = 0; i < path.length; i++) {
    const point = path[i];
    if (isErased(point)) {
      if (segment.length > 1) kept.push(segment);
      segment = [];
    } else {
      segment.push(point);
      if (i < path.length - 1) {
        const next = path[i + 1];
        const steps = Math.max(1, Math.ceil(Math.hypot(next.x - point.x, next.y - point.y) / 4));
        for (let step = 1; step < steps; step++) {
          const sample = { x: point.x + (next.x - point.x) * step / steps, y: point.y + (next.y - point.y) * step / steps };
          if (isErased(sample)) {
            if (segment.length > 1) kept.push(segment);
            segment = [];
          } else segment.push(sample);
        }
      }
    }
  }
  if (segment.length > 1) kept.push(segment);
  return kept.map((points) => ({
    ...shape, t: "freehand", points,
    x1: points[0].x, y1: points[0].y,
    x2: points[points.length - 1].x, y2: points[points.length - 1].y,
    fill: "none",
  }));
};

function Board({
  shapes = [],
  onChange,
  scale = 100,
  readOnly = false,
  company = null,
}) {
  const [tool, setTool] = useState("select");
  const [draft, setDraft] = useState(null);
  const [selected, setSelected] = useState(null);
  const [movePreview, setMovePreview] = useState(null);
  const [color, setColor] = useState("#1d2a2f");
  const [fill, setFill] = useState("#0f6b5c14");
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [gridOn, setGridOn] = useState(true);
  const [lengthOpen, setLengthOpen] = useState(false);
  const [lengthValue, setLengthValue] = useState("");
  const [boardMessage, setBoardMessage] = useState("");
  const [clearOpen, setClearOpen] = useState(false);
  const [eraserPreview, setEraserPreview] = useState([]);

  const svg = useRef(null);
  const undoStack = useRef([]);
  const redoStack = useRef([]);
  const gesture = useRef(null);

  const commit = (next) => {
    undoStack.current.push(clone(shapes));
    if (undoStack.current.length > 100) undoStack.current.shift();
    redoStack.current = [];
    onChange(next);
  };

  const undo = () => {
    if (!undoStack.current.length) return;
    redoStack.current.push(clone(shapes));
    onChange(undoStack.current.pop());
    setSelected(null);
    setDraft(null);
    setMovePreview(null);
  };

  const redo = () => {
    if (!redoStack.current.length) return;
    undoStack.current.push(clone(shapes));
    onChange(redoStack.current.pop());
    setSelected(null);
    setDraft(null);
    setMovePreview(null);
  };

  const deleteSelected = () => {
    if (selected === null) return;
    commit(shapes.filter((_, index) => index !== selected));
    setSelected(null);
  };

  useEffect(() => {
    if (readOnly) return undefined;

    const handleKeys = (event) => {
      const target = event.target;
      const tag = target?.tagName?.toLowerCase();
      if (
        ["input", "textarea", "select"].includes(tag) ||
        target?.isContentEditable
      ) return;
      if (lengthOpen || clearOpen) return;

      const key = event.key.toLowerCase();
      const mod = event.ctrlKey || event.metaKey;

      if (mod && key === "z") {
        event.preventDefault();
        event.shiftKey ? redo() : undo();
        return;
      }
      if (mod && key === "y") {
        event.preventDefault();
        redo();
        return;
      }
      if ((key === "delete" || key === "backspace") && selected !== null) {
        event.preventDefault();
        deleteSelected();
        return;
      }
      if (key === "escape") {
        setSelected(null);
        setDraft(null);
        setMovePreview(null);
        return;
      }

      const shortcuts = {
        v: "select",
        l: "line",
        a: "arrow",
        r: "rect",
        e: "ellipse",
        t: "triangle",
        d: "diamond",
        p: "freehand",
        x: "eraser",
      };
      if (!mod && shortcuts[key]) {
        setTool(shortcuts[key]);
        setSelected(null);
      }
    };

    window.addEventListener("keydown", handleKeys);
    return () => window.removeEventListener("keydown", handleKeys);
  }, [readOnly, selected, shapes, lengthOpen, clearOpen]);

  const pointFromEvent = (event) => {
    const rect = svg.current.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(W, Math.round(((event.clientX - rect.left) * W) / rect.width / 5) * 5)),
      y: Math.max(0, Math.min(H, Math.round(((event.clientY - rect.top) * H) / rect.height / 5) * 5)),
    };
  };

  const makeShape = (start, end, activeTool) => ({
    t: activeTool,
    x1: start.x,
    y1: start.y,
    x2: end.x,
    y2: end.y,
    color,
    fill: activeTool === "freehand" || activeTool === "line" || activeTool === "arrow" ? "none" : fill,
    width: strokeWidth,
  });

  const down = (event) => {
    if (readOnly || event.button > 0) return;
    const point = pointFromEvent(event);

    if (tool === "select") {
      if (event.target === svg.current || event.target.dataset?.drawingBackground === "true") setSelected(null);
      return;
    }

    svg.current.setPointerCapture(event.pointerId);

    if (tool === "eraser") {
      gesture.current = { type: "erase", pointerId: event.pointerId, points: [point] };
      setEraserPreview([point]);
      return;
    }

    const initialShape = makeShape(point, point, tool);
    if (tool === "freehand") initialShape.points = [point];
    gesture.current = { pointerId: event.pointerId, start: point };
    setDraft(initialShape);
  };

  const move = (event) => {
    if (gesture.current?.type === "erase") {
      const point = pointFromEvent(event);
      const previous = gesture.current.points[gesture.current.points.length - 1];
      const steps = Math.max(1, Math.ceil(Math.hypot(point.x - previous.x, point.y - previous.y) / 5));
      for (let step = 1; step <= steps; step++) {
        gesture.current.points.push({
          x: previous.x + (point.x - previous.x) * step / steps,
          y: previous.y + (point.y - previous.y) * step / steps,
        });
      }
      setEraserPreview([...gesture.current.points]);
      return;
    }
    if (!gesture.current || !draft) return;
    const point = pointFromEvent(event);

    if (draft.t === "freehand") {
      setDraft((current) => ({
        ...current,
        points: [...current.points, point],
        x2: point.x,
        y2: point.y,
      }));
      return;
    }

    const end = draft.t === "line" ? snapEnd(gesture.current.start, point) : point;
    setDraft((current) => ({ ...current, x2: end.x, y2: end.y }));
  };

  const up = (event) => {
    if (gesture.current?.type === "erase") {
      const points = [...gesture.current.points, pointFromEvent(event)];
      const next = shapes.flatMap((shape) => eraseFromShape(shape, points, 13));
      if (JSON.stringify(next) !== JSON.stringify(shapes)) commit(next);
      setSelected(null);
      setEraserPreview([]);
      gesture.current = null;
      return;
    }
    if (!gesture.current || !draft) return;
    const finalDraft = draft;
    const distance = Math.hypot(finalDraft.x2 - finalDraft.x1, finalDraft.y2 - finalDraft.y1);
    const enoughPoints = finalDraft.t === "freehand" && finalDraft.points?.length > 1;

    if (distance > 3 || enoughPoints) commit([...shapes, finalDraft]);
    gesture.current = null;
    setDraft(null);
  };

  const startMove = (event, index) => {
    if (readOnly || tool !== "select") return;
    event.stopPropagation();
    event.preventDefault();
    const point = pointFromEvent(event);
    setSelected(index);
    svg.current.setPointerCapture(event.pointerId);
    gesture.current = {
      type: "move",
      pointerId: event.pointerId,
      index,
      start: point,
      original: clone(shapes[index]),
    };
  };

  const moveSelected = (event) => {
    if (!gesture.current || gesture.current.type !== "move") return;
    const current = pointFromEvent(event);
    const dx = current.x - gesture.current.start.x;
    const dy = current.y - gesture.current.start.y;
    const original = gesture.current.original;

    if (original.t === "freehand") {
      setMovePreview({
        ...original,
        points: original.points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
        x1: original.x1 + dx,
        y1: original.y1 + dy,
        x2: original.x2 + dx,
        y2: original.y2 + dy,
      });
    } else {
      setMovePreview({
        ...original,
        x1: original.x1 + dx,
        y1: original.y1 + dy,
        x2: original.x2 + dx,
        y2: original.y2 + dy,
      });
    }
  };

  const finishMove = (event) => {
    if (gesture.current?.type === "move") {
      const current = pointFromEvent(event);
      const dx = current.x - gesture.current.start.x;
      const dy = current.y - gesture.current.start.y;
      const original = gesture.current.original;
      const finalShape = original.t === "freehand"
        ? {
            ...original,
            points: original.points.map((point) => ({ x: point.x + dx, y: point.y + dy })),
            x1: original.x1 + dx,
            y1: original.y1 + dy,
            x2: original.x2 + dx,
            y2: original.y2 + dy,
          }
        : {
            ...original,
            x1: original.x1 + dx,
            y1: original.y1 + dy,
            x2: original.x2 + dx,
            y2: original.y2 + dy,
          };
      const next = shapes.map((shape, index) =>
        index === gesture.current.index ? finalShape : shape
      );
      if (dx !== 0 || dy !== 0) commit(next);
    }
    gesture.current = null;
    setMovePreview(null);
  };

  const startNodeEdit = (event, index, node) => {
    if (readOnly || tool !== "select") return;
    event.stopPropagation();
    event.preventDefault();
    const point = pointFromEvent(event);
    setSelected(index);
    svg.current.setPointerCapture(event.pointerId);
    gesture.current = { type: "node", pointerId: event.pointerId, index, node, start: point, original: clone(shapes[index]) };
  };

  const updateNodePreview = (event) => {
    if (gesture.current?.type !== "node") return;
    const screenPoint = pointFromEvent(event);
    const original = gesture.current.original;
    const center = shapeCenter(original);
    const point = rotatePoint(screenPoint, center, -Number(original.rotation || 0));
    const updated = { ...original };
    if (gesture.current.node === "start") { updated.x1 = point.x; updated.y1 = point.y; }
    else if (gesture.current.node === "end") { updated.x2 = point.x; updated.y2 = point.y; }
    setMovePreview(updated);
  };

  const finishNodeEdit = (event) => {
    if (gesture.current?.type !== "node") return;
    const screenPoint = pointFromEvent(event);
    const original = gesture.current.original;
    const center = shapeCenter(original);
    const point = rotatePoint(screenPoint, center, -Number(original.rotation || 0));
    const updated = { ...original };
    if (gesture.current.node === "start") { updated.x1 = point.x; updated.y1 = point.y; }
    else if (gesture.current.node === "end") { updated.x2 = point.x; updated.y2 = point.y; }
    commit(shapes.map((shape, index) => index === gesture.current.index ? updated : shape));
    gesture.current = null;
    setMovePreview(null);
  };

  const rotatePoint = (point, center, degrees) => {
    const radians = degrees * Math.PI / 180;
    const dx = point.x - center.x, dy = point.y - center.y;
    return {
      x: center.x + dx * Math.cos(radians) - dy * Math.sin(radians),
      y: center.y + dx * Math.sin(radians) + dy * Math.cos(radians),
    };
  };

  const shapeCenter = (shape) => {
    if (shape.t === "freehand" && shape.points?.length) {
      const xs = shape.points.map((point) => point.x);
      const ys = shape.points.map((point) => point.y);
      return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
    }
    return { x: (shape.x1 + shape.x2) / 2, y: (shape.y1 + shape.y2) / 2 };
  };

  const startRotate = (event, index) => {
    if (readOnly || tool !== "select") return;
    event.stopPropagation();
    event.preventDefault();
    const point = pointFromEvent(event);
    const original = clone(shapes[index]);
    const center = shapeCenter(original);
    svg.current.setPointerCapture(event.pointerId);
    setSelected(index);
    gesture.current = {
      type: "rotate", pointerId: event.pointerId, index, original, center,
      startAngle: Math.atan2(point.y - center.y, point.x - center.x),
      initialRotation: Number(original.rotation || 0),
    };
  };

  const rotatedShape = (gestureState, event) => {
    const point = pointFromEvent(event);
    const angle = Math.atan2(point.y - gestureState.center.y, point.x - gestureState.center.x);
    const delta = (angle - gestureState.startAngle) * 180 / Math.PI;
    return { ...gestureState.original, rotation: gestureState.initialRotation + delta };
  };

  const updateRotationPreview = (event) => {
    if (gesture.current?.type !== "rotate") return;
    setMovePreview(rotatedShape(gesture.current, event));
  };

  const finishRotation = (event) => {
    if (gesture.current?.type !== "rotate") return;
    const state = gesture.current;
    const updated = rotatedShape(state, event);
    commit(shapes.map((shape, index) => index === state.index ? updated : shape));
    gesture.current = null;
    setMovePreview(null);
  };

  const setLength = () => {
    const shape = shapes[selected];
    if (!shape || shape.t !== "line") {
      setBoardMessage("Επίλεξε πρώτα μία γραμμή με το εργαλείο «Επιλογή».");
      return;
    }
    setLengthValue("");
    setLengthOpen(true);
  };

  const applyLength = (event) => {
    event.preventDefault();
    const match = lengthValue.match(/([\d.,]+)\s*(cm|εκ|m|μ)?/i);
    if (!match) {
      setBoardMessage("Πληκτρολόγησε έγκυρο μήκος, π.χ. 2.5 m ή 250 εκ.");
      return;
    }

    let value = parseFloat(match[1].replace(",", "."));
    if (!Number.isFinite(value) || value <= 0) {
      setBoardMessage("Το μήκος πρέπει να είναι μεγαλύτερο από μηδέν.");
      return;
    }
    if (/cm|εκ/i.test(match[2] || "")) value /= 100;

    const shape = shapes[selected];
    const dx = shape.x2 - shape.x1;
    const dy = shape.y2 - shape.y1;
    const factor = (value * scale) / (Math.hypot(dx, dy) || 1);

    commit(shapes.map((item, index) =>
      index === selected
        ? { ...item, x2: shape.x1 + dx * factor, y2: shape.y1 + dy * factor }
        : item
    ));
    setLengthOpen(false);
    setBoardMessage("");
  };

  const exportPdf = () => {
    if (!svg.current) return;
    const drawing = svg.current.cloneNode(true);
    drawing.querySelectorAll(".selection-outline").forEach((node) => node.remove());
    drawing.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    drawing.setAttribute("width", W);
    drawing.setAttribute("height", H);

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setBoardMessage("Ο browser μπλόκαρε το παράθυρο PDF. Επίτρεψε τα αναδυόμενα παράθυρα για αυτή τη σελίδα.");
      return;
    }

    printWindow.document.open();
    printWindow.document.write(`<!doctype html>
      <html lang="el">
      <head>
        <meta charset="utf-8" />
        <title>Σχέδιο έργου</title>
        <style>
          @page { size: A4 landscape; margin: 12mm; }
          html, body { margin: 0; padding: 0; background: #fff; }
          body { display: flex; align-items: center; justify-content: center; min-height: 100vh; }
          svg { width: 100%; height: auto; max-height: 180mm; }
          @media screen { body { padding: 24px; } }
        </style>
      </head>
      <body>${drawing.outerHTML}
        <script>
          window.onload = () => {
            window.focus();
            window.print();
          };
        <\/script>
      </body>
      </html>`);
    printWindow.document.close();
  };

  const renderShape = (shape, index, isDraft = false) => {
    const active = index === selected && !isDraft;
    const stroke = shape.color || "#1d2a2f";
    const width = shape.width || 3;
    const common = {
      fill: shape.fill ?? "none",
      stroke,
      strokeWidth: width,
      strokeLinejoin: "round",
      strokeLinecap: "round",
      vectorEffect: "non-scaling-stroke",
    };
    const props = {
      "data-shape-index": isDraft ? undefined : index,
      onPointerDown: (event) => !isDraft && startMove(event, index),
      style: { cursor: tool === "select" && !readOnly ? "move" : "inherit" },
    };

    let element = null;
    if (shape.t === "line" || shape.t === "arrow") {
      element = (
        <g>
          <line
            x1={shape.x1} y1={shape.y1} x2={shape.x2} y2={shape.y2}
            {...common}
            markerEnd={shape.t === "arrow" ? "url(#arrowHead)" : undefined}
          />
          {shape.t === "line" && (
            <text
              x={(shape.x1 + shape.x2) / 2 + 7}
              y={(shape.y1 + shape.y2) / 2 - 7}
              fill="#1d2a2f" stroke="none" fontSize="16"
            >
              {fmtLen(Math.hypot(shape.x2 - shape.x1, shape.y2 - shape.y1), scale)}
            </text>
          )}
        </g>
      );
    } else if (shape.t === "rect") {
      const x = Math.min(shape.x1, shape.x2);
      const y = Math.min(shape.y1, shape.y2);
      const w = Math.abs(shape.x2 - shape.x1);
      const h = Math.abs(shape.y2 - shape.y1);
      element = (
        <g>
          <rect x={x} y={y} width={w} height={h} {...common} />
          <text x={x + w / 2} y={y - 7} textAnchor="middle" fill="#1d2a2f" stroke="none" fontSize="15">
            {fmtLen(w, scale)}
          </text>
          <text x={x + w + 7} y={y + h / 2} fill="#1d2a2f" stroke="none" fontSize="15">
            {fmtLen(h, scale)}
          </text>
        </g>
      );
    } else if (shape.t === "ellipse") {
      const x = Math.min(shape.x1, shape.x2);
      const y = Math.min(shape.y1, shape.y2);
      const w = Math.abs(shape.x2 - shape.x1);
      const h = Math.abs(shape.y2 - shape.y1);
      element = (
        <g>
          <ellipse cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} {...common} />
          <text x={x + w / 2} y={y + h / 2} textAnchor="middle" fill="#1d2a2f" stroke="none" fontSize="15">
            {fmtLen(w, scale)} × {fmtLen(h, scale)}
          </text>
        </g>
      );
    } else if (shape.t === "triangle") {
      element = (
        <polygon
          points={`${shape.x1},${shape.y2} ${(shape.x1 + shape.x2) / 2},${shape.y1} ${shape.x2},${shape.y2}`}
          {...common}
        />
      );
    } else if (shape.t === "diamond") {
      const x = Math.min(shape.x1, shape.x2);
      const y = Math.min(shape.y1, shape.y2);
      const w = Math.abs(shape.x2 - shape.x1);
      const h = Math.abs(shape.y2 - shape.y1);
      element = (
        <polygon
          points={`${x + w / 2},${y} ${x + w},${y + h / 2} ${x + w / 2},${y + h} ${x},${y + h / 2}`}
          {...common}
        />
      );
    } else if (shape.t === "freehand") {
      const points = shape.points || [{ x: shape.x1, y: shape.y1 }, { x: shape.x2, y: shape.y2 }];
      element = (
        <polyline
          points={points.map((point) => `${point.x},${point.y}`).join(" ")}
          fill="none"
          stroke={stroke}
          strokeWidth={width}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    }

    const center = shapeCenter(shape);
    const rotation = Number(shape.rotation || 0);
    const handleStart = rotatePoint({ x: shape.x1, y: shape.y1 }, center, rotation);
    const handleEnd = rotatePoint({ x: shape.x2, y: shape.y2 }, center, rotation);
    const handleTop = rotatePoint({
      x: (Math.min(shape.x1, shape.x2) + Math.max(shape.x1, shape.x2)) / 2,
      y: Math.min(shape.y1, shape.y2) - 32,
    }, center, rotation);

    return (
      <g key={isDraft ? "draft" : index} {...props}>
        <g transform={shape.rotation ? `rotate(${shape.rotation} ${shapeCenter(shape).x} ${shapeCenter(shape).y})` : undefined}>
          {element}
        </g>
        {active && (
          <>
            <rect
              className="selection-outline"
              x={Math.min(shape.x1, shape.x2) - 7}
              y={Math.min(shape.y1, shape.y2) - 7}
              width={Math.abs(shape.x2 - shape.x1) + 14}
              height={Math.abs(shape.y2 - shape.y1) + 14}
              fill="none" stroke="#e07a00" strokeWidth="1.5" strokeDasharray="5 4" pointerEvents="none"
            />
            {!readOnly && (
              <>
                {(shape.t === "line" || shape.t === "arrow") && (
                  <>
                    <circle cx={handleStart.x} cy={handleStart.y} r="8" fill="#fff" stroke="#e07a00" strokeWidth="3"
                      style={{ cursor: "grab" }} onPointerDown={(event) => startNodeEdit(event, index, "start")} />
                    <circle cx={handleEnd.x} cy={handleEnd.y} r="8" fill="#fff" stroke="#e07a00" strokeWidth="3"
                      style={{ cursor: "grab" }} onPointerDown={(event) => startNodeEdit(event, index, "end")} />
                  </>
                )}
                <line x1={rotatePoint({
                    x: (Math.min(shape.x1, shape.x2) + Math.max(shape.x1, shape.x2)) / 2,
                    y: Math.min(shape.y1, shape.y2) - 7,
                  }, center, rotation).x}
                  y1={rotatePoint({
                    x: (Math.min(shape.x1, shape.x2) + Math.max(shape.x1, shape.x2)) / 2,
                    y: Math.min(shape.y1, shape.y2) - 7,
                  }, center, rotation).y}
                  x2={handleTop.x} y2={handleTop.y + 4} stroke="#e07a00" strokeWidth="2" pointerEvents="none" />
                <circle cx={handleTop.x} cy={handleTop.y} r="8" fill="#e07a00" stroke="#fff" strokeWidth="2"
                  style={{ cursor: "grab" }} onPointerDown={(event) => startRotate(event, index)} />
              </>
            )}
          </>
        )}
      </g>
    );
  };

  const tools = [
    ["select", "Επιλογή", "↖", "V"],
    ["freehand", "Μολύβι", "✎", "P"],
    ["line", "Γραμμή", "／", "L"],
    ["arrow", "Βέλος", "➜", "A"],
    ["rect", "Ορθογώνιο", "▭", "R"],
    ["ellipse", "Κύκλος / έλλειψη", "◯", "E"],
    ["triangle", "Τρίγωνο", "△", "T"],
    ["diamond", "Ρόμβος", "◇", "D"],
    ["eraser", "Γόμα ελεύθερη", "⌫", "X"],
  ];

  const displayedShapes = shapes.map((shape, index) =>
    movePreview && gesture.current?.index === index ? movePreview : shape
  );

  const watermarkOpacity = Math.min(
    100,
    Math.max(0, Number(company?.watermark_opacity ?? 10))
  ) / 100;

  return (
    <div className="drawing-area">
      {!readOnly && (
        <div className="bar no-print drawing-toolbar" style={{ flexWrap: "wrap", gap: 7, marginBottom: 12 }}>
          {tools.map(([key, label, symbol, shortcut]) => (
            <button
              key={key}
              type="button"
              className={tool === key ? "on" : "ghost"}
              onClick={() => { setTool(key); setSelected(null); }}
              title={`${label} (${shortcut})`}
            >
              {symbol} {label}
              <small style={{ marginLeft: 5, opacity: 0.65 }}>{shortcut}</small>
            </button>
          ))}

          <label className="drawing-control" style={{ display: "inline-flex", alignItems: "center", gap: 6 }} title="Χρώμα γραμμής">
            <span>Γραμμή</span>
            <input aria-label="Χρώμα γραμμής" type="color" value={color} onChange={(e) => setColor(e.target.value)} />
          </label>
          <label className="drawing-control" style={{ display: "inline-flex", alignItems: "center", gap: 6 }} title="Χρώμα γεμίσματος">
            <span>Γέμισμα</span>
            <input aria-label="Χρώμα γεμίσματος" type="color" value={fill.length === 7 ? fill : "#d9eee8"} onChange={(e) => setFill(e.target.value)} />
          </label>
          <label className="drawing-control">
            <span>Πάχος</span>
            <select aria-label="Πάχος γραμμής" value={strokeWidth} onChange={(e) => setStrokeWidth(Number(e.target.value))}>
              <option value="1">Λεπτό</option>
              <option value="2">Κανονικό</option>
              <option value="3">Μεσαίο</option>
              <option value="5">Παχύ</option>
              <option value="8">Πολύ παχύ</option>
            </select>
          </label>

          <button type="button" className="ghost" onClick={setLength}>Ορισμός μήκους</button>
          <button type="button" className="ghost" disabled={selected === null} onClick={deleteSelected}>Διαγραφή επιλεγμένου</button>
          <button type="button" className="ghost" disabled={!undoStack.current.length} onClick={undo} title="Αναίρεση (Ctrl+Z)">↶ Αναίρεση</button>
          <button type="button" className="ghost" disabled={!redoStack.current.length} onClick={redo} title="Επανάληψη (Ctrl+Y)">↷ Επανάληψη</button>
          <button type="button" className="ghost" onClick={() => setGridOn((value) => !value)}>{gridOn ? "▦ Απόκρυψη πλέγματος" : "▦ Εμφάνιση πλέγματος"}</button>
          <button type="button" className="ghost" onClick={exportPdf}>↓ Εξαγωγή PDF</button>
          <button type="button" className="danger" disabled={!shapes.length} onClick={() => setClearOpen(true)}>Καθαρισμός</button>
        </div>
      )}

      {readOnly && (
        <div className="bar no-print drawing-toolbar" style={{ justifyContent: "flex-end", marginBottom: 10 }}>
          <button type="button" className="ghost" onClick={exportPdf}>↓ Εξαγωγή PDF</button>
        </div>
      )}

      {boardMessage && (
        <div className="app-notice error" role="status">
          <span>{boardMessage}</span>
          <button type="button" onClick={() => setBoardMessage("")}>×</button>
        </div>
      )}

      <svg
        ref={svg}
        className="board"
        viewBox={`0 0 ${W} ${H}`}
        onPointerDown={down}
        onPointerMove={(event) => {
          if (gesture.current?.type === "move") moveSelected(event);
          else if (gesture.current?.type === "node") updateNodePreview(event);
          else if (gesture.current?.type === "rotate") updateRotationPreview(event);
          else move(event);
        }}
        onPointerUp={(event) => {
          if (gesture.current?.type === "move") finishMove(event);
          else if (gesture.current?.type === "node") finishNodeEdit(event);
          else if (gesture.current?.type === "rotate") finishRotation(event);
          else up(event);
        }}
        onPointerCancel={() => { gesture.current = null; setDraft(null); setMovePreview(null); setEraserPreview([]); }}
        style={{ touchAction: "none", width: "100%", display: "block", background: "#fff", borderRadius: 10, cursor: tool === "select" ? "default" : "crosshair" }}
      >
        <defs>
          <pattern id="boardGrid" width="50" height="50" patternUnits="userSpaceOnUse">
            <path d="M50 0H0V50" fill="none" stroke="#e3e8e5" strokeWidth="1" />
          </pattern>
          <marker id="arrowHead" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto">
            <path d="M0,0 L0,6 L9,3 z" fill={color} />
          </marker>
        </defs>

        <rect
          data-drawing-background="true"
          width={W}
          height={H}
          fill={gridOn ? "url(#boardGrid)" : "#fff"}
        />

        {/* Λογότυπο επιχείρησης ως υδατογράφημα πίσω από τα σχήματα */}
        {company?.logo_url && (
          <image
            href={company.logo_url}
            x="250"
            y="150"
            width="500"
            height="300"
            preserveAspectRatio="xMidYMid meet"
            opacity={watermarkOpacity}
            pointerEvents="none"
          />
        )}

        {displayedShapes.map((shape, index) => renderShape(shape, index))}
        {draft && renderShape(draft, -1, true)}
        {eraserPreview.length > 0 && (
          <>
            <polyline
              points={eraserPreview.map((point) => `${point.x},${point.y}`).join(" ")}
              fill="none"
              stroke="#e11d48"
              strokeWidth="26"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.22"
              pointerEvents="none"
            />
            {eraserPreview.length === 1 && (
              <circle cx={eraserPreview[0].x} cy={eraserPreview[0].y} r="13"
                fill="#e11d48" fillOpacity="0.18" stroke="#e11d48" strokeWidth="1.5"
                strokeDasharray="4 3" pointerEvents="none" />
            )}
          </>
        )}
      </svg>

      <div className="sub" style={{ marginTop: 8 }}>
        {shapes.length} αντικείμενα · Κλίμακα: {scale} εικονοστοιχεία / μέτρο
        {eraserPreview.length > 0 && (
          <strong style={{ display: "block", color: "#be123c", marginTop: 4 }}>
            Προεπισκόπηση γόμας: θα αφαιρεθούν τμήματα από {shapes.filter((shape) => eraseFromShape(shape, eraserPreview, 13).length !== 1 || JSON.stringify(eraseFromShape(shape, eraserPreview, 13)[0]) !== JSON.stringify(shape)).length} αντικείμενα. Άφησε το κουμπί για εφαρμογή.
          </strong>
        )}
      </div>
      {!readOnly && (
        <div className="sub drawing-help" style={{ marginTop: 5 }}>
          Συντομεύσεις: V επιλογή · P μολύβι · L γραμμή · A βέλος · R ορθογώνιο · E έλλειψη · T τρίγωνο · D ρόμβος · X γόμα · Ctrl+Z αναίρεση · Ctrl+Y επανάληψη · Delete διαγραφή. Με Επιλογή σύρεις τα σχήματα. Στις γραμμές, οι δύο λευκές κουκίδες αλλάζουν μήκος/άκρα. Η πορτοκαλί κουκίδα περιστρέφει το επιλεγμένο σχέδιο. Η Γόμα σβήνει μόνο το τμήμα που περνάς.
        </div>
      )}

      {lengthOpen && (
        <Modal title="Ορισμός μήκους γραμμής" onClose={() => setLengthOpen(false)}>
          <form onSubmit={applyLength}>
            <label>
              Μήκος (π.χ. 2.5 m ή 250 εκ.)
              <input autoFocus value={lengthValue} onChange={(e) => setLengthValue(e.target.value)} placeholder="π.χ. 2.5 m" required />
            </label>
            <div className="client-actions">
              <button type="button" className="ghost" onClick={() => setLengthOpen(false)}>Ακύρωση</button>
              <button type="submit">Εφαρμογή</button>
            </div>
          </form>
        </Modal>
      )}

      {clearOpen && (
        <Modal title="Καθαρισμός σχεδίου" onClose={() => setClearOpen(false)}>
          <p>Θέλεις να διαγραφούν όλα τα σχήματα από το σχέδιο;</p>
          <div className="client-actions">
            <button className="ghost" onClick={() => setClearOpen(false)}>Ακύρωση</button>
            <button className="danger" onClick={() => { commit([]); setSelected(null); setClearOpen(false); }}>Καθαρισμός σχεδίου</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default Board;
