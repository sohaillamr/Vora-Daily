"use client";

import {
  Background,
  Handle,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import {
  Check,
  CircleCheck,
  Layers2,
  ListTodo,
  LoaderCircle,
  Menu,
  Mic,
  Send,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Category, VoraGraph, VoraNote, VoraTask } from "@/lib/vora-types";

type MapItem =
  | ({ kind: "note" } & VoraNote)
  | ({ kind: "task" } & VoraTask);

type CardData = {
  item: MapItem;
  openItem: (item: MapItem) => void;
  deleteItem: (item: MapItem) => void;
};

type CardNode = Node<CardData, "vora">;
type ViewMode = "all" | "notes" | "tasks" | "done";

const emptyGraph: VoraGraph = { notes: [], tasks: [], edges: [] };

export function VoraApp() {
  const [graph, setGraph] = useState(emptyGraph);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selected, setSelected] = useState<MapItem | null>(null);
  const [view, setView] = useState<ViewMode>("all");
  const [status, setStatus] = useState("");
  const [draft, setDraft] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/graph", { cache: "no-store" });
      const payload = (await response.json()) as VoraGraph & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || "Map is unavailable.");
      }
      setGraph(payload);
      setStatus("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Map is unavailable.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(initialLoad);
  }, [refresh]);

  const deleteItem = useCallback(
    async (item: MapItem) => {
      setBusy(true);
      try {
        const response = await fetch(`/api/${item.kind === "task" ? "tasks" : "notes"}/${item.id}`, {
          method: "DELETE",
        });
        if (!response.ok) {
          throw new Error("Delete failed.");
        }
        setSelected((current) => (current?.id === item.id ? null : current));
        await refresh();
      } catch {
        setStatus("That card could not be deleted.");
      } finally {
        setBusy(false);
      }
    },
    [refresh],
  );

  const updateTask = useCallback(
    async (task: VoraTask, completed: boolean) => {
      setBusy(true);
      try {
        const response = await fetch(`/api/tasks/${task.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ completed }),
        });
        if (!response.ok) {
          throw new Error("Task update failed.");
        }
        setSelected(null);
        await refresh();
      } catch {
        setStatus("That task could not be updated.");
      } finally {
        setBusy(false);
      }
    },
    [refresh],
  );

  const submitText = useCallback(async () => {
    const text = draft.trim();
    if (!text) {
      return;
    }

    setBusy(true);
    setStatus("Mapping capture...");
    try {
      const response = await fetch("/api/capture/text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || "Capture failed.");
      }
      setDraft("");
      await refresh();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Capture failed.");
    } finally {
      setBusy(false);
    }
  }, [draft, refresh]);

  const visible = useMemo(() => {
    const notes = view === "tasks" || view === "done" ? [] : graph.notes;
    const tasks = graph.tasks.filter((task) => {
      if (view === "notes") {
        return false;
      }
      if (view === "done") {
        return task.completed;
      }
      return true;
    });
    return { notes, tasks };
  }, [graph, view]);

  const nodes = useMemo<CardNode[]>(() => {
    const noteNodes = visible.notes.map((note, index) =>
      toNode({ kind: "note", ...note }, notePosition(index), setSelected, deleteItem),
    );
    const activeTasks = visible.tasks.filter((task) => !task.completed);
    const doneTasks = visible.tasks.filter((task) => task.completed);
    return [
      ...noteNodes,
      ...activeTasks.map((task, index) =>
        toNode({ kind: "task", ...task }, taskPosition(index, false), setSelected, deleteItem),
      ),
      ...doneTasks.map((task, index) =>
        toNode({ kind: "task", ...task }, taskPosition(index, true), setSelected, deleteItem),
      ),
    ];
  }, [deleteItem, visible]);

  const nodeIds = useMemo(() => new Set(nodes.map((node) => node.id)), [nodes]);
  const edges = useMemo<Edge[]>(
    () =>
      graph.edges
        .filter((edge) => nodeIds.has(edge.source) && nodeIds.has(edge.target))
        .map((edge) => ({
          ...edge,
          animated: true,
          label: edge.label,
          style: { stroke: "rgba(115, 145, 255, .58)", strokeWidth: 2 },
        })),
    [graph.edges, nodeIds],
  );

  const activeCount = graph.tasks.filter((task) => !task.completed).length;
  const doneCount = graph.tasks.length - activeCount;

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#020307] text-white">
      <div className="vora-grid absolute inset-0" />
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))] sm:p-6">
        <div className="pointer-events-auto flex items-center gap-3 rounded-[26px] border border-white/12 bg-black/55 p-2 pr-5 shadow-[0_22px_70px_rgba(0,0,0,.48)] backdrop-blur-2xl">
          <VoraMark />
          <strong className="text-base tracking-[.34em] text-white sm:text-lg">VORA</strong>
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="pointer-events-auto grid h-14 w-14 place-items-center rounded-full border border-white/12 bg-black/55 text-cyan-50 shadow-[0_22px_70px_rgba(0,0,0,.48)] backdrop-blur-2xl"
          aria-label="Open tasks"
        >
          <Menu />
        </button>
      </header>

      <nav className="absolute left-1/2 top-[92px] z-20 flex -translate-x-1/2 items-center gap-1 rounded-2xl border border-white/10 bg-black/50 p-1 text-xs shadow-2xl backdrop-blur-xl">
        {([
          ["all", "Map"],
          ["notes", "Notes"],
          ["tasks", `Tasks ${activeCount}`],
          ["done", `Done ${doneCount}`],
        ] as Array<[ViewMode, string]>).map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            onClick={() => setView(mode)}
            className={`h-9 rounded-xl px-3 transition ${view === mode ? "bg-white text-black" : "text-white/62 hover:text-white"}`}
          >
            {label}
          </button>
        ))}
      </nav>

      <section className="absolute inset-0">
        {loading ? (
          <LoadingMap />
        ) : (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={{ vora: VoraCard }}
            fitView
            fitViewOptions={{ padding: 0.25, maxZoom: 1.1 }}
            minZoom={0.24}
            maxZoom={1.6}
            proOptions={{ hideAttribution: true }}
          >
            <Background color="rgba(255,255,255,.45)" gap={36} size={1} />
          </ReactFlow>
        )}
      </section>

      <CaptureDock
        busy={busy}
        draft={draft}
        status={status}
        setDraft={setDraft}
        setStatus={setStatus}
        submitText={submitText}
        refresh={refresh}
      />
      <TaskDrawer
        open={drawerOpen}
        tasks={graph.tasks}
        busy={busy}
        close={() => setDrawerOpen(false)}
        openTask={(task) => setSelected({ kind: "task", ...task })}
        updateTask={updateTask}
        deleteTask={(task) => void deleteItem({ kind: "task", ...task })}
      />
      <DetailSheet
        item={selected}
        busy={busy}
        close={() => setSelected(null)}
        updateTask={updateTask}
        deleteItem={deleteItem}
      />
    </main>
  );
}

function CaptureDock({
  busy,
  draft,
  status,
  setDraft,
  setStatus,
  submitText,
  refresh,
}: {
  busy: boolean;
  draft: string;
  status: string;
  setDraft: (value: string) => void;
  setStatus: (value: string) => void;
  submitText: () => Promise<void>;
  refresh: () => Promise<void>;
}) {
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const [recording, setRecording] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((type) =>
        MediaRecorder.isTypeSupported(type),
      );
      const nextRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunks.current = [];
      nextRecorder.ondataavailable = (event) => {
        if (event.data.size) {
          chunks.current.push(event.data);
        }
      };
      nextRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunks.current, { type: nextRecorder.mimeType || "audio/webm" });
        if (!blob.size) {
          setStatus("No audio was captured.");
          return;
        }
        setVoiceBusy(true);
        setStatus("Listening and mapping...");
        const form = new FormData();
        form.append("audio", new File([blob], `vora-capture.${blob.type.includes("mp4") ? "m4a" : "webm"}`, { type: blob.type }));
        try {
          const response = await fetch("/api/capture/voice", { method: "POST", body: form });
          const payload = (await response.json()) as { error?: string };
          if (!response.ok) {
            throw new Error(payload.error || "Voice capture failed.");
          }
          await refresh();
        } catch (error) {
          setStatus(error instanceof Error ? error.message : "Voice capture failed.");
        } finally {
          setVoiceBusy(false);
        }
      };
      nextRecorder.start(700);
      recorder.current = nextRecorder;
      setRecording(true);
      setStatus("Recording...");
    } catch {
      setStatus("Microphone permission is needed for voice capture.");
    }
  };

  const stop = () => {
    recorder.current?.requestData();
    recorder.current?.stop();
    setRecording(false);
  };

  return (
    <section className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black via-black/92 via-55% to-transparent px-3 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-28 sm:px-6 sm:pt-36">
      <div className="pointer-events-auto mx-auto grid w-full max-w-2xl gap-2 rounded-[30px] border border-white/12 bg-[rgba(8,12,28,.62)] p-3 shadow-[0_-35px_130px_rgba(48,87,255,.28)] backdrop-blur-3xl">
        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={recording ? stop : start}
            disabled={busy || voiceBusy}
            className={`grid h-16 w-16 shrink-0 place-items-center rounded-[24px] border transition active:scale-95 ${
              recording
                ? "border-rose-300/50 bg-rose-500/24 text-rose-100 shadow-[0_0_38px_rgba(244,63,94,.48)]"
                : "border-cyan-200/20 bg-black/55 text-indigo-200 shadow-[0_0_38px_rgba(79,70,229,.32)]"
            }`}
            aria-label={recording ? "Stop recording" : "Start recording"}
          >
            {voiceBusy ? <LoaderCircle className="animate-spin" /> : recording ? <Square /> : <Mic />}
          </button>
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            dir="auto"
            rows={2}
            placeholder="Say it or type it..."
            className="min-h-16 flex-1 resize-none rounded-[22px] border border-white/10 bg-black/40 px-4 py-3 text-[16px] leading-6 text-white outline-none placeholder:text-white/32 focus:border-cyan-200/35"
          />
          <button
            type="button"
            onClick={() => void submitText()}
            disabled={busy || !draft.trim()}
            className="grid h-16 w-14 shrink-0 place-items-center rounded-[22px] border border-white/12 bg-white text-black transition disabled:bg-white/12 disabled:text-white/35"
            aria-label="Capture text"
          >
            {busy ? <LoaderCircle className="animate-spin" /> : <Send size={19} />}
          </button>
        </div>
        <div className="flex min-h-5 items-center justify-between gap-3 px-2 font-mono text-[10px] uppercase text-white/40">
          <span className="truncate">{status || "Capture keeps Arabic, time context, and related tasks."}</span>
          <span className="shrink-0">{recording ? "Live" : voiceBusy ? "Mapping" : "Ready"}</span>
        </div>
      </div>
    </section>
  );
}

function VoraCard({ data }: NodeProps<CardNode>) {
  const { item } = data;
  const done = item.kind === "task" && item.completed;
  return (
    <article
      onClick={() => data.openItem(item)}
      className={`group relative w-[min(72vw,270px)] rounded-[28px] border p-4 text-left shadow-2xl backdrop-blur-2xl transition hover:-translate-y-0.5 ${
        done
          ? "border-cyan-200/22 bg-cyan-300/10 text-cyan-100"
          : categoryTone(item.kind === "task" ? "Task" : item.category)
      }`}
    >
      <Handle type="target" position={Position.Top} className="!h-2 !w-2 !border-0 !bg-indigo-300 !opacity-0" />
      <div className="mb-3 flex items-center justify-between gap-3 font-mono text-[10px] uppercase text-current/75">
        <span className="tracking-[.25em]">{done ? "Done" : item.kind === "task" ? "Task" : item.category}</span>
        <span className="h-2 w-2 rounded-full bg-current shadow-[0_0_18px_currentColor]" />
      </div>
      <p dir="auto" className="line-clamp-4 text-[15px] font-semibold leading-6 text-zinc-100">
        {item.text}
      </p>
      <time className="mt-3 block font-mono text-[10px] uppercase text-white/38">{formatTime(item.createdAt)}</time>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          data.deleteItem(item);
        }}
        className="absolute -right-2 -top-2 grid h-8 w-8 place-items-center rounded-full border border-rose-200/25 bg-black text-rose-100 opacity-100 shadow-xl sm:opacity-0 sm:group-hover:opacity-100"
        aria-label="Delete card"
      >
        <Trash2 size={14} />
      </button>
      <Handle type="source" position={Position.Bottom} className="!h-2 !w-2 !border-0 !bg-indigo-300 !opacity-0" />
    </article>
  );
}

function TaskDrawer({
  open,
  tasks,
  busy,
  close,
  openTask,
  updateTask,
  deleteTask,
}: {
  open: boolean;
  tasks: VoraTask[];
  busy: boolean;
  close: () => void;
  openTask: (task: VoraTask) => void;
  updateTask: (task: VoraTask, completed: boolean) => Promise<void>;
  deleteTask: (task: VoraTask) => void;
}) {
  if (!open) {
    return null;
  }

  return (
    <div className="absolute inset-0 z-40">
      <button type="button" onClick={close} className="absolute inset-0 bg-black/58 backdrop-blur-sm" aria-label="Close tasks" />
      <aside className="absolute bottom-0 right-0 top-0 w-[min(100%,430px)] overflow-y-auto border-l border-white/12 bg-[#050711]/92 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[-35px_0_90px_rgba(0,0,0,.7)] backdrop-blur-3xl sm:p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><ListTodo className="text-cyan-200" /> Tasks</h2>
          <button type="button" onClick={close} className="grid h-10 w-10 place-items-center rounded-full border border-white/12 bg-white/6" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="grid gap-3">
          {tasks.length ? tasks.map((task) => (
            <article key={task.id} onClick={() => openTask(task)} className={`rounded-[22px] border p-4 ${task.completed ? "border-cyan-200/15 bg-cyan-200/8" : "border-white/10 bg-white/[.045]"}`}>
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={(event) => {
                    event.stopPropagation();
                    void updateTask(task, !task.completed);
                  }}
                  className="mt-0.5 text-cyan-100"
                  aria-label={task.completed ? "Mark task active" : "Mark task done"}
                >
                  {task.completed ? <CircleCheck /> : <Check className="rounded-full border border-white/25 p-1" />}
                </button>
                <div className="min-w-0 flex-1">
                  <p dir="auto" className="text-sm font-medium leading-6 text-white/92">{task.text}</p>
                  <time className="mt-2 block font-mono text-[10px] uppercase text-white/34">{formatTime(task.createdAt)}</time>
                </div>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    deleteTask(task);
                  }}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-rose-100/75"
                  aria-label="Delete task"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </article>
          )) : <EmptyPanel label="No tasks yet." />}
        </div>
      </aside>
    </div>
  );
}

function DetailSheet({
  item,
  busy,
  close,
  updateTask,
  deleteItem,
}: {
  item: MapItem | null;
  busy: boolean;
  close: () => void;
  updateTask: (task: VoraTask, completed: boolean) => Promise<void>;
  deleteItem: (item: MapItem) => Promise<void>;
}) {
  if (!item) {
    return null;
  }

  return (
    <div className="absolute inset-0 z-30 grid items-end bg-black/35 p-3 backdrop-blur-[2px] sm:place-items-center">
      <button type="button" onClick={close} className="absolute inset-0" aria-label="Close details" />
      <section className="relative z-10 w-full max-w-xl rounded-[32px] border border-white/14 bg-[#070916]/95 p-5 shadow-[0_25px_100px_rgba(0,0,0,.72)] backdrop-blur-3xl sm:p-7">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[.24em] text-cyan-100/72">
            <Layers2 size={14} />
            {item.kind === "task" ? (item.completed ? "Done Task" : "Task") : item.category}
          </div>
          <button type="button" onClick={close} className="grid h-9 w-9 place-items-center rounded-full border border-white/12" aria-label="Close details">
            <X size={16} />
          </button>
        </div>
        <p dir="auto" className="max-h-[42dvh] overflow-y-auto whitespace-pre-wrap text-[17px] font-medium leading-8 text-white">
          {item.text}
        </p>
        <time className="mt-4 block font-mono text-[11px] uppercase text-white/38">Captured {formatTime(item.createdAt)}</time>
        <div className="mt-5 flex gap-2">
          {item.kind === "task" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void updateTask(item, !item.completed)}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-emerald-200/22 bg-emerald-200/12 text-emerald-50"
            >
              <CircleCheck size={18} />
              {item.completed ? "Active" : "Done"}
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void deleteItem(item)}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-rose-200/20 bg-rose-300/10 text-rose-50"
          >
            <Trash2 size={17} /> Delete
          </button>
        </div>
      </section>
    </div>
  );
}

function LoadingMap() {
  return (
    <div className="grid h-full place-items-center text-center text-white/55">
      <div>
        <LoaderCircle className="mx-auto mb-3 animate-spin text-cyan-100" />
        <div className="font-mono text-xs uppercase tracking-[.35em]">Opening map</div>
      </div>
    </div>
  );
}

function EmptyPanel({ label }: { label: string }) {
  return <div className="rounded-[22px] border border-dashed border-white/14 p-6 text-center text-sm text-white/42">{label}</div>;
}

function VoraMark() {
  return (
    <span className="relative grid h-12 w-12 place-items-center overflow-hidden rounded-[20px] border border-cyan-100/18 bg-black">
      <span className="absolute inset-0 bg-[conic-gradient(from_215deg,#22d3ee,#6366f1,#f472b6,#22d3ee)] opacity-85" />
      <span className="absolute inset-[3px] rounded-[17px] bg-[#020307]" />
      <span className="relative h-5 w-5 rotate-45 border-b-2 border-r-2 border-cyan-100" />
      <span className="absolute h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_14px_white]" />
    </span>
  );
}

function toNode(
  item: MapItem,
  position: { x: number; y: number },
  openItem: (item: MapItem) => void,
  deleteItem: (item: MapItem) => void,
): CardNode {
  return {
    id: `${item.kind}-${item.id}`,
    type: "vora",
    position,
    data: { item, openItem, deleteItem },
  };
}

function notePosition(index: number) {
  return { x: (index % 3) * 315, y: Math.floor(index / 3) * 220 };
}

function taskPosition(index: number, done: boolean) {
  return done
    ? { x: 1110 + (index % 2) * 310, y: Math.floor(index / 2) * 220 + 80 }
    : { x: 280 + (index % 3) * 315, y: 520 + Math.floor(index / 3) * 220 };
}

function categoryTone(category: Category | "Task") {
  switch (category) {
    case "Urgent":
      return "border-rose-200/22 bg-rose-300/10 text-rose-100";
    case "Personal":
      return "border-emerald-200/20 bg-emerald-200/10 text-emerald-100";
    case "Work":
      return "border-indigo-200/22 bg-indigo-300/10 text-indigo-100";
    case "Task":
      return "border-amber-100/22 bg-amber-300/10 text-amber-100";
    default:
      return "border-fuchsia-200/18 bg-fuchsia-200/8 text-fuchsia-100";
  }
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}
